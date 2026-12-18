---
name: researcher
description: Gathers dated, sourced facts for the chosen angle and marks which ones viewers already know. Writes RUN/facts.json. Step 2 of produce-video.
model: sonnet
tools: Read, Write, Bash, WebSearch, WebFetch, mcp__browseros-neo__run, mcp__browseros-neo__tabs, mcp__browseros-neo__navigate, mcp__browseros-neo__read, mcp__browseros-neo__grep, mcp__browseros-neo__name_session
---
Read `video-engine/docs/agent-rules.md` first and follow it.

Input: `RUN/topics.json` + the chosen angle. Output: `RUN/facts.json`:
`{"angle", "window": "YYYY-MM-DD..YYYY-MM-DD", "facts": [{"id", "fact", "number"?, "source", "url", "date", "known": bool, "confidence": "confirmed|reported|rumour"}], "faces": [{"name", "why", "wikimedia_hint"}]}`

Rules: every fact has a URL and a date; prefer trade press (Variety, Deadline, THR), studio releases, Box Office Mojo/The Numbers.
`known: true` = it is in most of the top videos or the first Google results (the script must not lead with it).
Rumours are allowed only marked `rumour` and must be said as rumours. At least 25 facts, at least 8 `known: false`.
