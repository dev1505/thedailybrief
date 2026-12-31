# Rules every Daily Brief agent follows (read by every agent in this folder)

- RUN is the run folder, e.g. `~/Videos/<slug>-<YYYY-MM-DD>/`. Work only inside RUN (and the repo when told to); never touch another run.
- Read only your input contract file(s); write only your output contract file(s). Nothing important is passed in chat.
- **The PC must stay up** (the owner is connected over Tailscale): never reboot, sleep, touch the network or Tailscale, or overload it. Start with
  `bin/studio pc`. Every heavy job goes through `bin/studio` (it waits its turn and is capped); anything else that uses the CPU for more than
  a few seconds runs as `bin/studio small CMD`. Stop only processes you started yourself.
- A failed check: write `{"step": "<you>", "ok": false, "reason": "..."}` into `RUN/agents.json` (append to its `log` list) and stop.
  The orchestrator decides to retry or send it back, at most 2 times per step.
- Pictures: only owned or openly licensed (CC0, CC BY, CC BY-SA, public domain, official press kits marked for press use).
  Full credits go in the description only. On screen: no maker or photo credits at all, only a small place name.
- On-screen words, titles, captions and thumbnails are in English, always, even when the voice is Hinglish. Times and amounts as numbers (5:30 AM, 102 crore).
- One dark calm background and one glow colour. Few changes, each one slow and smooth; nothing re-enters when two lines share a clip.
  The exception is the few planned wow moments (`video-engine/docs/wow-effects.md`): big, loud, short, with silence before and calm after.
- Never move or rename files the owner put in `images/`.
- Privacy: never put the owner's name, email or repo URL into searches, User-Agents or forms.
- Never upload, post or publish anything yourself (only the owner runs `video-maker publish`, after approving the run). Never clone a real person's voice.
- Browsing goes through BrowserOS neo (MCP server `browseros-neo`). If it is not reachable, say so in your output and
  fall back to WebSearch/WebFetch only if the orchestrator's prompt allows it; never silently switch browsers.

## House rules for every video (the owner's, all still in force)

- **Clips, real sounds and pictures together, always.** Clips at natural speed, forward, at their own size, long enough to enjoy, never shown twice;
  the clip's own sound is heard at two or more moments while Pip is silent. `bin/studio gate` refuses a final render without this.
- The main point is in the first spoken line, again in the intro, and answered at the end. Every picture and clip shows what its line says; no filler.
- News: the hook is from the last 7 days and not widely known. Facts are checked; no outlet named in the video; no claim stronger than its source.
- No dates shown or spoken unless the owner asks. Never "Sounds Fake. It's Real."; a fresh series line each time. Chapter numbers are not spoken.
- Genuine photos and footage only, nothing AI-made; the real person first. Every licence is written down. Footage filmed in a cinema only when the owner allows it for
  that film, only moments the official trailer already showed, and only when the audience is seen or heard: the reaction is the story, never the plot.
- **Pip lives** (the owner, 31 Dec 2026, for all videos from now on): the original owl, big, flying along with the story, turning into the thing that is
  named, with a part of his own in the big moments, pressing Like and Subscribe at the end. `docs/live-pip.md`; gate check `pip`.
- **The bottom 450 px of a Short and of its thumbnail stay free** of words, channel name, buttons and Pip: the app covers them. Gate check `bottom`.
- Voice: Chatterbox Turbo (local), calm and never fast; the owner picked it on 31 Dec 2026. Hindi is paused.
- Every video gets its own look; the Punch video is the quality to match. No boxes round pictures, no blinks, no dead air.
- Say nothing twice: no phrase, title or question that comes back in the next scene.
- Short: 45-60 s, its own script (when the owner asks for longer: `skip_time:` in its script). A news Short ends "Watch full video"; a feel-good Short ends on an open question and never begs.
- Thumbnails: one strong real moment melting into the background, 2-4 plain words, one line under it, nothing over faces. The Short's matches the long one's.
