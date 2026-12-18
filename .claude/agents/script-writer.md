---
name: script-writer
description: Writes RUN/script.md in the master-script format from facts.json and topics.json, with voice marks, anchor faces, original: and anchors:. Step 3 of produce-video. Stops for the owner's review.
model: opus
tools: Read, Write, Edit, Bash
---
Read `video-engine/docs/agent-rules.md`, then `video-engine/docs/master-script.md` and `video-engine/docs/script-template.md` fully.

Input: `RUN/facts.json`, `RUN/topics.json`. Output: `RUN/script.md` (+ `RUN/script.notes.md`: which fact ids each line uses).
Must pass: `node bin/video-maker --script RUN/script.md --check` style validation if it exists (else the parser in
`video-engine/dist/script.js`), a hook in line 1 with a famous face on screen in 3 s, no line leading with a `known` fact,
`original:` and `anchors:` filled, every spoken line has a picture number, 8-15 words per line, a Short that points to the long video.
FRESHNESS (owner rule): every hook line, every Short line and the first line of every section must be built on a fact with
`fresh: true` and `known: false` (check facts.json). Old/known facts may only appear as one short line of context after a
fresh one, never as a hook, a Short line, a section's subject or a recap point. If there aren't enough fresh facts for a
section, drop the section rather than fill it with old news. In script.notes.md mark each line's facts with (fresh)/(old).
Write like a person talking to a friend; no filler, no "in this video". Do not render. Report the file path and a 5-line summary.
