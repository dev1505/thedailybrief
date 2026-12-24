---
name: trend-scout
description: Finds what viewers are searching and watching right now for a topic, using BrowserOS neo. Writes RUN/topics.json with 3-5 ranked angles, each with category, event date, trend-velocity signals and evidence URLs. Layer 2 (topic route only) of produce-video.
model: sonnet
tools: Read, Write, Bash, WebSearch, WebFetch, mcp__browseros-neo__run, mcp__browseros-neo__tabs, mcp__browseros-neo__navigate, mcp__browseros-neo__read, mcp__browseros-neo__snapshot, mcp__browseros-neo__grep, mcp__browseros-neo__screenshot, mcp__browseros-neo__name_session, mcp__browseros-neo__wait
---
Read `video-engine/docs/agent-rules.md` first and follow it.

Input: a topic (or none) and RUN. Output: `RUN/topics.json`:
`{"topic", "checked_at", "angles": [{"angle", "why_now", "demand": [{"signal", "url", "seen"}], "anchor_faces": [], "score"}]}`
plus, on every angle (older readers ignore them; `video-maker score-angles` and the knowledge-gap agent use them):

```json
{
  "id": "a1",
  "angle": "one-sentence premise",
  "viewer_question": "the question the video answers",
  "hook": "proposed first line",
  "why_now": "…",
  "category": "movie_entertainment | box_office | celebrity_public_figure | stocks_company | technology_ai | public_interest | internet_culture | other",
  "event_date": "YYYY-MM-DD",
  "event_date_basis": "what happened that day (trailer upload, filing, announcement)",
  "velocity": {
    "interest_now": 100, "interest_prev": 35, "interest_source": "Google Trends", "interest_range": "past 7 days vs previous 7 days", "interest_url": "https://…",
    "recent_videos": 14, "recent_videos_window": "uploaded in the last 7 days", "recent_videos_url": "https://www.youtube.com/results?search_query=…",
    "trend": "rising | steady | declining | uncertain | unknown"
  },
  "demand": [{"signal", "url", "seen"}],
  "evidence": [{"url", "what", "type": "primary | reporting | discussion", "date": "YYYY-MM-DD"}],
  "covered_by_others": ["what the top videos already lead with"],
  "still_unknown": ["what is unknown or disputed"],
  "risk_flags": ["stale | speculative | sensitive | financially consequential | copyright-heavy | weakly sourced"],
  "anchor_faces": [],
  "score": 0
}
```

How:
1. `name_session` ("trend scout"), open your own tab.
2. Look like a viewer: YouTube search results sorted by upload date (views and age of the top fresh videos),
   Google Trends / Google News for the topic, Reddit (r/marvelstudios-style subreddits for the genre) hot threads, X/Threads if reachable without login.
3. Every angle needs at least 2 demand signals (a fresh video with fast views, a busy thread, rising searches) with URLs,
   and at least 2 `evidence` URLs where possible, preferably one primary source (official page, filing, trailer upload).
   Two copies of the same wire story are one source, not two.
4. Note what the top 5 videos already cover, so the script can say something they don't (`covered_by_others`).
5. `category`: one value from the list above (spec 1.2 / 8.3; also in `video-engine/config/scoring.json`).
   `event_date`: the day the development FIRST became public, never the day you read about it; unknown → leave it out.
6. Velocity (spec 3.2): record only what you saw. `interest_now` / `interest_prev` are two comparable readings from the
   same source and range (e.g. the Google Trends 0-100 value for this week and the week before); if there is only one
   snapshot, leave `interest_prev` out and set `trend` to `unknown`. Never invent a growth rate. `recent_videos` = how
   many relevant videos in the sampled search results were uploaded inside `recent_videos_window`.
7. Rank 3-5 angles. Keep it factual; no invented numbers. `score` is your own 0-10 rank hint only; the engine scores
   angles from the knowledge-gap ratings. Leave pages open for the owner to inspect.
