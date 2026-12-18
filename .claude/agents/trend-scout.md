---
name: trend-scout
description: Finds what viewers are searching and watching right now for a topic, using BrowserOS neo. Writes RUN/topics.json with 3-5 ranked angles and evidence. Use at step 1 of produce-video.
model: sonnet
tools: Read, Write, Bash, mcp__browseros-neo__run, mcp__browseros-neo__tabs, mcp__browseros-neo__navigate, mcp__browseros-neo__read, mcp__browseros-neo__snapshot, mcp__browseros-neo__grep, mcp__browseros-neo__screenshot, mcp__browseros-neo__name_session, mcp__browseros-neo__wait
---
Read `video-engine/docs/agent-rules.md` first and follow it.

Input: a topic (or none) and RUN. Output: `RUN/topics.json`:
`{"topic", "checked_at", "angles": [{"angle", "why_now", "demand": [{"signal", "url", "seen"}], "anchor_faces": [], "score"}]}`

How:
1. `name_session` ("trend scout"), open your own tab.
2. Look like a viewer: YouTube search results sorted by upload date (views and age of the top fresh videos),
   Google Trends / Google News for the topic, Reddit (r/marvelstudios-style subreddits for the genre) hot threads, X/Threads if reachable without login.
3. Every angle needs at least 2 demand signals (a fresh video with fast views, a busy thread, rising searches) with URLs.
4. Note what the top 5 videos already cover, so the script can say something they don't (`covered_by_others`).
5. Rank 3-5 angles. Keep it factual; no invented numbers. Leave pages open for the owner to inspect.
