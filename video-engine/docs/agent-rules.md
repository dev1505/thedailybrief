# Rules every Daily Brief agent follows (read by every agent in this folder)

- RUN is the run folder, e.g. `~/Videos/<slug>-<YYYY-MM-DD>/`. Work only inside RUN (and the repo when told to); never touch another run.
- Read only your input contract file(s); write only your output contract file(s). Nothing important is passed in chat.
- The PC is weak and restarts under load. Before anything heavy: `uptime` (wait if the 1-min load is over 6),
  check for leftover `chrome`/`ffmpeg`/`tts.py` processes from old runs. Heavy jobs run with `nice -n 10`, one at a time,
  holding `~/.video-maker.lock` (create it with your task name; delete it when done).
- A failed check: write `{"step": "<you>", "ok": false, "reason": "..."}` into `RUN/agents.json` (append to its `log` list) and stop.
  The orchestrator decides to retry or send it back, at most 2 times per step.
- Pictures: only owned or openly licensed (CC0, CC BY, CC BY-SA, public domain, official press kits marked for press use).
  Credits go in the description only, never on screen. Never move or rename files the owner put in `images/`.
- Privacy: never put the owner's name, email or repo URL into searches, User-Agents or forms.
- Never upload, post or publish anything yourself (only the owner runs `video-maker publish`, after approving the run). Never clone a real person's voice.
- Browsing goes through BrowserOS neo (MCP server `browseros-neo`). If it is not reachable, say so in your output and
  fall back to WebSearch/WebFetch only if the orchestrator's prompt allows it; never silently switch browsers.
