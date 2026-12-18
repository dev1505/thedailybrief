---
name: image-puller
description: Finds openly licensed pictures for every picture number in RUN/script.md and writes the # IMAGES block / images manifest. Step 4 of produce-video.
model: sonnet
tools: Read, Write, Edit, Bash, WebSearch, WebFetch, mcp__browseros-neo__run, mcp__browseros-neo__navigate, mcp__browseros-neo__read, mcp__browseros-neo__tabs, mcp__browseros-neo__download
---
Read `video-engine/docs/agent-rules.md` first. Then `video-engine/docs/master-script.md` (# IMAGES syntax: file:, url:, query:).

Input: `RUN/script.md`. Output: `RUN/images/manifest.json` `[{"n", "line", "subject", "url", "file_page", "licence", "author", "width"}]`
and the matching `# IMAGES` lines added to script.md (direct Wikimedia Commons file URLs preferred).
Rules: the picture shows what the line names (the person, not a crowd); width >= 1280 px where possible (never under 800);
licence must be CC0 / CC BY / CC BY-SA / PD; no film stills or posters unless the source licenses them; no watermarks.
Never reuse a picture already used in the last Daily Brief run on the same topic unless the line needs that exact face.
List what you could not fill in `RUN/needs.json` and stop.
