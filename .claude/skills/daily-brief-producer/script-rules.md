# Script rules: write so people can't stop watching

Learned from the channel's first week (15–17 Dec 2026):
- 90% of views came from the Shorts feed; long videos got under 35 views each.
- The two Shorts that worked (about 50% stayed to watch) opened on a familiar face and a surprising claim:
  "He's NOT Iron Man Anymore!"
- The one that flopped (22% stayed) opened on a busy poster and a plain comparison.
- The audience is Indian, mostly on phones.

Every script (long, Short, Reel; English and Hindi) is checked against this list before rendering.

## 1. Only tell people something new
- Cut anything the viewer already knows from the title or poster: "Dune 3 releases tomorrow", "Avengers is a
  Marvel film", "it stars Zendaya". One short setup line is allowed; then go straight to the new stuff.
- Good material: a number they haven't seen, a behind-the-scenes fact, a comparison that surprises, what it
  means for *them* (price, date, where to watch, whether to wait), and what happens next.
- Every line must pass the "so what?" test. If the viewer could shrug, cut it or add the consequence.
- **Always show the popular faces, even when the news is about someone new.** People search for, stop for and
  click on faces they already know: the lead star, the classic character, the franchise icon. A story about a new
  cast member still opens on (or quickly shows) the famous face it connects to: "Downey is back, and this new face
  is the reason". Say only the new fact about them, never their life story.

## 2. Talk like a friend, not a newsreader
- Banned words, because normal people don't use them or they mean nothing: outlets, headlines, coverage,
  publications, sources say, metrics, sentiment, trajectory, amid, slated, garnered, touted, per reports,
  tracking (say "early numbers"), gross (say "earned"/"made" unless the contrast matters), aggregate,
  consensus ("most critics"), domestic ("in America"), overseas ("outside America").
- Never say media counts ("122 headlines", "15 outlets"). Nobody cares how many websites wrote about it.
- Numbers: one per line at most; round them ("about 17 and a half crore", not "₹17.61 crore" in speech, unless the
  exact figure is the punch). Always give a comparison so the number means something ("that's more than X did").
- Short sentences: 6–14 words. One idea per line. Contractions (it's, don't, that's).
- Speak to the viewer: "you", "your", questions. Indian frame of reference first (₹, Indian cities, Indian
  release dates, Indian films for comparison).

## 3. Hook: the first 2 seconds decide everything
- Line 1 is a surprising claim, a strong opinion or a question, in under 10 words. No greeting, no channel name,
  no "today we're talking about".
- Line 2 raises the stakes or adds a number. Line 3 opens a loop: promise an answer that only comes at the end
  ("…and the last one is the one nobody's talking about").
- First frame: a face or character, big and close, with 3–5 words of text. Never a poster grid.

## 4. Keep them watching
- Open loops: tease what's coming ("hold that number, it matters in a minute") and pay it off later.
- Pattern change every 6–10 seconds: new picture, new number, question, punchline or tone shift.
- A punchline every 3–4 lines: a light joke, a sharp comparison, a wink. Friendly, never mean, never about real
  people's looks, religion or politics. Mark them `"cue": "punch"`.
  Examples: "Three hours of sand. Bring water." / "Paul Atreides has had a rough week. Again."
- Twist near the end: the most surprising fact is saved for the last third.
- No filler transitions ("moving on", "now let's talk about", "next up").
- **A picture for every line.** Every spoken line has its own picture number (`[3]`) in the master script. A
  Short needs **5–10+ different pictures** (and a long video 15+), each with a different entry effect
  (automatic). Comparisons get a split screen: `[8, 9] [vs: A | B]`. Pictures are shown whole, never cut.
- **Sound tricks, sparingly:** one `~stretched~` word per video ("whaaaat", the caption and the voice both draw
  it out) and a `[pause 0.6–1.0]` before the big reveal. More than that gets annoying.

## 5. Ending: earn the like, the comment and the follow
- Last story line: the payoff of the opening loop.
- One question the viewer genuinely wants to answer (a choice: "Dune or Avengers, which one first?").
- Follow line with a concrete reason to come back: "I'm posting the first-day numbers tomorrow. Follow so you
  don't miss it." Never a generic "like and subscribe".
- Shorts: the last line should flow back into the first line so the loop replays smoothly.

## 6. Lengths
| format | length | spoken words | structure |
|---|---|---|---|
| Short / Reel | 35–60 s | 90–150 | hook 3 lines → 3–4 beats → twist → question + follow |
| Long | ~3 min | 420–480 | hook → 1-line intro → 4–5 sections, each with one new fact and one punch → twist → ending |

## 7. Accuracy
- Facts only from `research.json` or a cited source; keep the source list in the review file.
- No spoilers for films and series: plot details stop at what the official trailer shows.
- Rumours are labelled as rumours, or left out.

## 8. Self-check before render
- [ ] Is anything here something the viewer already knew? Cut it.
- [ ] Any banned word? Replace it.
- [ ] Would a 17-year-old in Pune get every sentence on the first listen?
- [ ] Is there a punchline at least every 4 lines?
- [ ] Does line 1 make you want line 2?
- [ ] Is the opening question answered at the end?
- [ ] Is there a reason to follow that isn't "subscribe"?
- [ ] Is the famous face on screen in the first 3 seconds?
- [ ] Does every line have a picture number, and does the Short use at least 5 different pictures?
