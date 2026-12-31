# Making the audio from a script (English)

This guide takes a script you wrote to a finished narration you have listened to. Every command runs from the project
folder (`~/Desktop/Projects/latestvids`). How the voice works inside: `.claude/skills/video-audio/SKILL.md`.

## 0. Once per computer: install the backup voice

```bash
./setup-english-voice.sh
```

This installs the local voice (Pocket TTS "jean", plus the Kokoro voices) into `~/.local/share/daily-brief/english-voice`.
It needs about 2 GB of disk and no sudo, and it speaks a test line into `/tmp/english-voice-test.wav`.

The channel voice is **Chatterbox Turbo** (Resemble AI, MIT) with a speaker of the VCTK corpus (CC BY 4.0), on this PC: `bash video-engine/setup-chatterbox.sh`.
The owner chose it by ear on 31 December 2026 ("this one was something we can consider with"; the quicker ones were "too damn fast"), so it speaks
calmly, about 165 words a minute, and is never sped up. If it can't run, the video is voiced with Ava (Microsoft edge, online), then with jean.
A long `[pause]` lets a new run of sentences begin; a line that must be understood at once stands alone before one. To hear another take of a line, delete
its entry in `voice/cache.json` and preview again.

## 1. Write the script so it sounds right

Make a folder for the video and write `script.md` there. Start from `video-engine/docs/script-template.md`; all the
rules are in `video-engine/docs/master-script.md`. What matters for the voice:

| You write | You hear |
|---|---|
| `.` `?` `!` | a breath of about half a second before the next sentence |
| `…` | a longer beat, about 0.7 s: `₹131 crore on day one… and it's still not number one.` |
| `🎯 Doom has the armour… hmm, Pushpa has the swag.` | setup, a beat, then the tag a little quicker (a punch line) |
| `~No~` | "Nooooo": the word drawn out, on screen too. Use it once or twice per video |
| `[pause 0.8]` at the end of a line | 0.8 s of silence after it, the beat before a reveal |
| `[say: …]` | the voice says this instead of the written text (for a name it gets wrong) |
| `**₹164 crore**` | the words are underlined on screen while they're spoken |

- **Full sentences.** Use 8 to 15 words per line. Very short lines make the pictures and captions jump.
- **Numbers.** Write them as digits (`₹131 crore`, `$72 million`, `2026`). The voice reads them as words and the screen keeps the digits.
- **Abbreviations.** "Jr.", "Dr." and "vs" are read as Junior, Doctor and versus, and they don't end a sentence.

## 2. Make the voice and listen (no rendering)

```bash
nice -n 10 node bin/video-maker --script ~/Videos/<folder>/script.md --preview-only
```

This makes the voice for the long video and the Short in 2 to 4 minutes; no video frames are rendered. Then open
the preview in a browser and press play:

- Short: `~/Videos/<folder>/en-short/index.html`
- Long video: `~/Videos/<folder>/en/index.html`

The audio alone is in `en-short/audio.m4a` and `en/audio.m4a`.

Only the Short: `nice -n 10 node bin/video-maker --brief ~/Videos/<folder>/brief.short.json --preview-only`

## 3. Fix what you don't like, then run it again

Edit `script.md` and run the same command. Only the lines you changed are spoken again; the rest comes from the cache.

| Problem | Fix |
|---|---|
| A word is said wrong | `[say: …]` on that line, spelled the way it should sound |
| A sentence runs into the next | end it with `.` or `…`, or add `[pause 0.6]` |
| The whole Short is too fast or slow | `--rate-en-short -5%` (slower) or `+5%` (faster); the long video uses `--rate-en` |
| You want another voice | `--voice-en andrew` (or `jean`, `ryan`, `christopher`, `af_heart`); ava is the default, local jean the fallback if edge fails |
| Pauses feel too long or short overall | the numbers are in `PAUSES` in `video-engine/python/tts.py` |

## 4. Compare voices on the same video

```bash
R=~/Videos/<folder>
for v in jean ryan andrew; do
  mkdir -p $R/voices/$v && cp $R/brief.short.json $R/voices/$v/ && cp -r $R/images $R/voices/$v/
  nice -n 10 node bin/video-maker --brief $R/voices/$v/brief.short.json --preview-only --voice-en $v
done
```

Each voice gets its own folder: `voices/<name>/en-short/index.html`. They run one at a time on purpose, to keep the computer responsive.

## 5. Make the final video

When the preview sounds right:

```bash
nice -n 10 node bin/video-maker --script ~/Videos/<folder>/script.md --workers 2
```

- Re-running skips everything already done.
- If the computer restarts mid-render, run the same command again; `node bin/video-maker status ~/Videos/<folder>` shows where it stopped.
- The description (`youtube.json` / `description.txt`) already has the voice credit: "Voice: Kyutai Pocket TTS (CC BY 4.0)".
