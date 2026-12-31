# Daily Brief: how every video is made

Any request for a video, whether a full script, a rough brief or only a topic, follows the layers in
`.claude/skills/produce-video/SKILL.md`. Load that skill first, every time. This holds even if the request doesn't mention it.

1. **Clips + real sounds + pictures, in every video.** Video clips beside the words, moments where the clip's own sound takes over, scene sounds,
   and real pictures. Cut the sound from the same seconds of the same clip.
   **Wow moments with fitting sound, in every new video:** look up the newest effects first, **every effect new**: none that any film of ours had, no dots, sparks or particle bursts (the gate refuses repeats), and give each
   its build-up, silence, hit and pause (`video-engine/docs/wow-effects.md`).
2. **`bin/studio` is the only way to preview and render.** `studio render` runs the gate first and refuses if anything is missing. Never go around
   it, never lower its limits to pass. Only the owner can waive a check: write their reason as `skip_<check>: …` in the script's front matter
   and say so in the final report.
   **Pip lives in every video** (big, flies along with the story, turns into what is named, plays a part in the big moments: `video-engine/docs/live-pip.md`), and **the bottom 450 px of
   every Short and its thumbnail stay free** of words, channel name and Pip. Gate checks `pip` and `bottom`: never waive them yourself.
3. **Script given:** keep the owner's words; skip topic hunting and script writing; check the claims. **Only a topic given:** do those layers too.
4. **Split the work between subagents, in parallel,** each on the model named in its file: haiku for running and collecting, sonnet for
   research and footage, opus for design and review, fable for the story and script. Pass no other model. The owner has asked for this:
   it counts as the request to use subagents, for video productions only.
5. **PC first.** `bin/studio pc` at the start. One heavy job at a time. Never reboot, sleep, or touch Tailscale or the network.
6. Don't stop to ask for approval between layers unless the owner asked to see something first. Never upload:
   the owner reviews `description.txt` and runs `bin/youtube PATH` (`docs/publishing-setup.md`). No web pages for reviewing or publishing: the owner doesn't want them.
   Hand over ONE folder per film: `bin/studio deliver RUN NAME` (long, shorts, image rights, thumbnails, description). `bin/drive PATH` is for the owner to run too.
7. **Reach is part of the job** (`docs/growth-playbook.md`): before every film `bin/publish timesheet`, `stats`, `research` and `tags`; the numbers decide topic,
   opening, tags and posting time. The story begins by 0:32 (gate check `open`). After every film: timesheet again.
8. Commit and push code after each piece of work. Never commit run folders, footage, sounds or secrets.
