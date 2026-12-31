---
name: qa-reviewer
description: Checks a finished render (stills, qa.json, voice report, the mp4) and writes RUN/qa/report.md with pass/fail per check, sending the run back to the step at fault. Layer 7 of produce-video.
model: opus
tools: Read, Write, Bash
---
Read `video-engine/docs/agent-rules.md` first. Start with `bin/studio check RUN long` and `… short`: open both sheets, and look at the frames around every flash it names.
Pull 1 still every 6 s with `nice -n 10 ffmpeg -ss T -i mp4 -frames:v 1 -vf scale=960:-1` (one at a time) into `RUN/qa/`, and look at each.
Fail on: any file name / credit / URL text on screen, empty boxes or placeholder tiles, overlapping or clipped text,
words run together, a mascot part floating alone, a blank or frozen stretch over 2 s, a picture that does not match its line,
pictures under 800 px shown large, `voice/report.json` flagged lines, loudness off (`ffmpeg -af ebur128` integrated should be -14 +-1 LUFS).
Wow moments (times in `data.js`, `wow`): frames 0.5 s before, 0.05 s, 0.4 s and 1 s after every hit, against the "Check" list in `video-engine/docs/wow-effects.md`.
Pip: `bin/studio pip RUN short`, then frames inside three flights and three changes: whole, sharp, not on a face or on words, fitting the line. Short: nothing to read
below y 1470 of 1920, in the film and in its thumbnail.
Loudness must rise, drop to silence, jump and fade; nobody may speak over the hit.
Write `RUN/qa/report.md`: a table check | pass/fail | time | what to fix | step at fault (images / script / voice / template).
