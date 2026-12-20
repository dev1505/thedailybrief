<!-- Repo copy of the master spec (original: Downloads/THE_DAILY_BRIEF_AI_VIDEO_STUDIO_MASTER_SPEC.md). Changed 2026-12-19: constraint 6, §11.4 (asset attribution only, in the description; no news sources), Phase 7 and the acceptance list now allow uploads only on the owner's explicit per-run approval. -->

# The Daily Brief — AI Video Studio Master Specification

**Purpose:** Upgrade the existing video-production repository into a reliable, mostly automated, CPU-only production system for interesting, original, source-backed English and Hindi/Hinglish news explainers.

**This document is the project brief and implementation contract for Claude Code.** Claude Code must inspect the real repository before changing it. The design below is the target, not permission to replace working components blindly.

---

## 0. Non-negotiable constraints

These constraints take priority over every architecture suggestion in this document.

1. **No GPU.** The system must run on the existing laptop using CPU, RAM, disk and the tools already installed. Do not introduce CUDA, ROCm, GPU-only packages, GPU-hosted workers or assumptions about VRAM.
2. **No 3D video production.** Do not introduce Blender, 3D scenes, 3D characters, 3D rendering or a GPU-based animation pipeline. Keep the mascot and all motion graphics 2D.
3. **Keep the current local voice model.** Audio is generated locally. Do not replace it with a cloud TTS provider. Do not recommend or integrate paid voice services. Improve the existing voice pipeline through script preparation, pronunciation handling, chunking, audio QA and efficient local processing.
4. **No new paid services or subscriptions.** Claude/Claude Code is the only paid AI service assumed by this project. Do not require paid news APIs, paid image libraries, paid stock footage, paid transcription, paid TTS, paid analytics, paid databases, paid hosting or paid automation platforms.
5. **Prefer existing software and free sources.** Reuse the current Node.js/Python/FFmpeg/Chrome-or-Chromium/BrowserOS setup and existing local tools. Add a dependency only when it is free, open-source or already available, useful on CPU, and justified by a concrete need.
6. **Publishing only on the owner's explicit per-run approval.** Generate a complete upload kit. Nothing is uploaded, scheduled or published until the owner has reviewed that exact run and approved it (`video-maker review-publish` → `approve`, typed run name; the approval is hash-locked to the files and texts and expires after 48 h), and then runs `video-maker publish`. No automatic commenting; the pinned comment and other items in `config/publish-manual.json` stay manual. Agents never upload.
7. **Preserve manual control.** Every important stage must be independently runnable, inspectable, editable and repeatable.
8. **Do not lose progress.** A closed terminal, interrupted render, failed agent or laptop restart must not destroy completed work. The run folder is the durable source of truth.
9. **One render at a time.** Keep the render queue serial. Do not run a second render while another is using the browser capture or FFmpeg pipeline.
10. **No fabricated facts, dates, quotes, source URLs, view counts, licensing rights or QA results.** Mark uncertainty explicitly and stop when the evidence is insufficient.
11. **No private personal data sent to research providers.** Research requests contain public topic information only.
12. **Do not make every video look or sound identical.** Preserve channel identity while giving each story a distinct narrative, visual treatment and editorial point of view.

If a suggested feature conflicts with these constraints, do not implement it. Record the conflict and propose a compliant alternative.

---

## 1. What The Daily Brief makes

### 1.1 One-line positioning

The Daily Brief turns a topic people are talking about into a short, animated, story-led explainer in English and natural Hindi/Hinglish. It explains what happened, what is genuinely new, why it matters and what to watch next.

### 1.2 Audience and editorial identity

Primary audience: Indian and global viewers who want a quick, understandable explanation of important or interesting developments. Hindi output should sound like natural contemporary Indian Hinglish, not formal textbook Hindi. English should be conversational and clear to a general audience.

The subject areas currently include:

- Movies, entertainment, celebrities and box-office developments.
- Business, companies, markets and notable stock movements.
- Technology, AI and product developments.
- Major public-interest stories and internet/culture topics when they have a strong, verifiable angle.

Do not force every topic into every category. The channel's identity is not “read every headline”; it is “explain the most interesting part of a story quickly and clearly.”

### 1.3 Four target outputs per accepted topic

| Output | Target length | Aspect ratio | Primary destination |
|---|---:|---:|---|
| English long | About 3 minutes; normally 2:45–3:30 | 16:9 | YouTube |
| Hindi long | About 3 minutes; normally 2:45–3:30 | 16:9 | YouTube |
| English Short/Reel | 40–59 seconds; always under 60 seconds for the current format | 9:16 | YouTube Shorts and Instagram Reels |
| Hindi Short/Reel | 40–59 seconds; always under 60 seconds for the current format | 9:16 | YouTube Shorts and Instagram Reels |

The four outputs are the default production target. A topic may be rejected before production if it cannot support an accurate, interesting story. Do not pad a weak topic just to produce four files. If one language version cannot be adapted naturally without changing the meaning, flag it for review rather than publishing a poor translation.

### 1.4 Signature elements

- A recognizable 2D mascot host remains on screen and reacts to the story.
- The opening should quickly feature a recognizable person, company, film, product or event when it is genuinely relevant.
- The first seconds must deliver a fresh, specific reason to watch.
- The story must have a meaningful development, contrast, surprise or explanatory payoff.
- The ending should explain what happens next, what remains unknown or what the viewer should watch for.
- Natural local-model narration with well-planned pauses and emphasis.
- Sound effects support important moments; they must not overwhelm the voice.
- On-screen words and facts are synchronized to narration.
- Pictures and footage are openly licensed or otherwise clearly cleared for the intended use. When in doubt, create original 2D graphics instead.
- Each genre has a suitable visual language. Keep brand consistency but avoid interchangeable videos.
- No clutter, text collisions, unexplained visuals, empty image slots or meaningless transitions.

---

## 2. The main strategic change: select stories, not headlines

The greatest editorial risk is producing a video about a fact that is technically trending but already known to almost everyone who follows the subject. A current headline is not automatically a good video idea.

The system must optimize for **audience value and story differentiation**, not the number of facts collected or the number of videos produced.

### 2.1 The central editorial test

Before accepting a story, answer these questions:

1. What does the target viewer probably already know?
2. What is the important part they may not know?
3. What is the most interesting question this story can answer?
4. What reliable evidence supports that answer?
5. Why is this story relevant now?
6. What can the video explain that a headline or ordinary news recap cannot?
7. Can the story deliver a satisfying payoff in approximately three minutes and a separate one-idea Short?

If the system cannot answer these questions with evidence, it must not pretend the story is fresh.

### 2.2 Separate topic popularity from story novelty

Maintain separate scores for:

- **Topic interest:** whether people are searching, watching or discussing the subject.
- **Angle novelty:** whether this particular explanation offers something not already repeated everywhere.
- **Timeliness:** whether the story is relevant now.
- **Evidence strength:** whether the important claims can be verified.
- **Audience fit:** whether the story suits The Daily Brief.

A popular subject can have a poor angle. A less popular subject can have a strong angle. Do not allow popularity alone to override weak novelty or weak evidence.

### 2.3 Novelty labels

Every proposed fact or angle must use one of these labels:

- `NEW`: a genuinely new development, with an identifiable event date and evidence.
- `UNDERREPORTED`: valid information that is not prominent in the current coverage sample.
- `CONTEXT`: useful background required to understand the story.
- `KNOWN`: commonly repeated information that should not be presented as the exclusive discovery.
- `RUMOUR`: unconfirmed claim, clearly described as unconfirmed if editorially useful.
- `CONTRADICTED`: reliable sources materially disagree or evidence disproves the claim.
- `OUTDATED`: once true, but no longer current or relevant.
- `OPINION`: analysis, interpretation or prediction rather than an established fact.

A novelty label is an editorial estimate, not a claim about every viewer. Explain the basis for `UNDERREPORTED` and `KNOWN` with the coverage sample used.

### 2.4 Knowledge-gap research method

For each candidate angle, inspect a recent and relevant sample of:

- YouTube search results and recent videos about the subject.
- Google Trends or equivalent public trend views where accessible.
- Reputable publications and specialist sources.
- Original announcements, filings, interviews, trailers, company statements or other primary material.
- Relevant public discussion and recurring audience questions, where accessible without paid access and within the source's terms.

Record the date and sample size. Identify the repeated claims and most common framing. Compare the proposed angle against those repeated claims.

Do not claim that a topic is “not covered anywhere” after checking a handful of results. Use calibrated language such as “less prominent in the sample reviewed.”

Do not infer a competitor's click-through rate, retention, watch time or traffic sources from public data. These are not generally available for other channels. Public views, upload dates and visible engagement can be recorded when available, but they are not private analytics.

### 2.5 Repeat-topic memory

Maintain a searchable history of topics, angles, facts, hooks and major claims used in previous Daily Brief videos. Before accepting a candidate:

- Check whether the same subject was covered recently.
- Check whether the same angle was already used.
- Check whether the same facts and hook structure are being recycled.
- Decide whether a new development materially changes the story.

A follow-up video is allowed when there is a genuinely new development or a clearly different explanatory question. Do not make a near-duplicate because a topic remains popular.

---

## 3. Topic discovery and ranking

### 3.1 Free discovery sources

Use the tools and browser access already available. Prefer public, first-party and reputable sources:

- BrowserOS for browser-based discovery and inspection.
- Google Trends public pages for relative search interest where available.
- YouTube search and publicly visible video details for topic and coverage sampling.
- Public RSS feeds from established news organisations and specialist publications.
- Official company, studio, government, regulator, exchange and event pages.
- Official press releases, investor relations pages, filings and interview transcripts.
- Public community discussions as discovery signals, not proof.

Do not make the whole pipeline depend on one website, undocumented endpoint or brittle scraper. Use RSS and official pages where possible. Respect robots rules, site terms, rate limits and access restrictions. If a source blocks access, skip it or use another source; do not attempt to bypass controls.

Optional: the YouTube Data API may be evaluated later if the user is willing to configure a free Google Cloud project and OAuth/API access. It is not a hard dependency. Do not assume API quota is unlimited; check the live official quota documentation before implementation. The system must still work through the existing browser workflow and manual inputs if API setup is unavailable.

### 3.2 Trend velocity

Store observations over time rather than pretending that one snapshot reveals momentum. Candidate topic records should include:

- Discovery timestamp.
- Source name and source URL.
- Search interest observation and the date range, when available.
- Number of relevant recent videos found in the sampled search results.
- Visible view counts and video publication dates where available.
- Number and type of source articles found.
- Whether official or primary-source information has emerged.
- Whether the subject is rising, steady, declining or uncertain.

Calculate growth only when at least two comparable observations exist. If historical snapshots do not exist, mark velocity as `unknown`; do not invent a growth rate.

### 3.3 Candidate story angles

Generate 3–5 distinct angles for a user-supplied topic, and a ranked daily shortlist when running discovery without a topic. Each angle must have:

- A one-sentence premise.
- The viewer question it answers.
- The proposed hook.
- The key new/underreported evidence.
- Why the story matters now.
- What is already widely covered.
- What is still unknown or disputed.
- At least two supporting links where possible, preferably including a primary source.
- Risk flags: stale, speculative, sensitive, financially consequential, copyright-heavy or weakly sourced.

The two-link target is a minimum discovery standard, not permission to treat two copies of the same wire story as independent confirmation.

### 3.4 Initial configurable scoring model

Use the following initial weights. Keep them in configuration rather than hardcoding them. These are editorial heuristics, not YouTube ranking factors.

| Factor | Weight |
|---|---:|
| Audience fit | 20 |
| Angle novelty / knowledge gap | 20 |
| Timeliness | 15 |
| Curiosity and strength of the central question | 15 |
| Evidence quality | 15 |
| Story and emotional potential | 10 |
| Visual potential | 5 |
| **Total** | **100** |

Apply an explicit saturation penalty, for example 0–20 points, after the initial score. Keep both the raw score and the penalty visible. A strong score must never compensate for a false, unsupported or misleading central claim.

Initial routing guidance:

- `80–100`: strong candidate; proceed to deeper research if evidence is adequate.
- `65–79`: possible candidate; investigate the angle further or propose a better angle.
- `50–64`: normally hold or reject; only proceed if a distinctive evidence-backed angle emerges.
- Below `50`: reject.

Hard rejection rules override scores:

- No verifiable central claim.
- No meaningful story beyond a repeated headline.
- The key development is old and no new angle exists.
- The story depends on unsupported speculation.
- The topic is outside the channel's intended audience without a strong reason.
- The story cannot be explained accurately in the target runtime.

Recalibrate weights after enough channel data exists. Do not tune them from one successful or failed video.

---

## 4. Research and fact verification

### 4.1 Research objective

Do not collect 25 facts just to reach a quota. Collect enough strong evidence to tell one complete story. For a three-minute explainer, 8–15 useful facts may be more effective than 25 weak or repetitive facts. Use more when the subject genuinely requires it.

### 4.2 Fact record

Every important fact must have a structured record similar to:

```json
{
  "fact_id": "F001",
  "claim": "The exact claim in plain language",
  "status": "verified",
  "novelty_label": "UNDERREPORTED",
  "event_date": "2026-12-18",
  "publication_date": "2026-12-18",
  "retrieved_at": "2026-12-19T00:00:00+05:30",
  "source_title": "Source page title",
  "source_url": "https://example.org/source",
  "source_type": "official_statement",
  "primary_source": true,
  "independent_confirmation": [],
  "contradicting_sources": [],
  "confidence": "high",
  "importance": "high",
  "audience_awareness_estimate": "low",
  "why_it_matters": "Explanation of relevance",
  "approved_for_script": true
}
```

Use real dates and URLs only. The example values above are placeholders, not facts.

### 4.3 Dates must never be conflated

For every current-affairs claim, distinguish:

- When the event actually happened.
- When the source first reported it.
- When the source was updated.
- When the research system retrieved it.

An article published today about an event from last week is not automatically breaking news. If the event date is unknown, write `unknown` and flag it.

Use Asia/Kolkata for user-facing dates and local run names. Store timestamps with timezone offsets or in UTC consistently. Never silently move a date because a session restarted.

### 4.4 Source quality

Prefer, in order:

1. Original documents, official statements, regulatory filings, company announcements, court documents or direct source material.
2. Direct interviews, transcripts, earnings calls and attributable statements.
3. Reputable specialist publications with original reporting.
4. Established news organisations.
5. Secondary reporting that clearly identifies its sources.
6. Public social posts and community discussion as leads only.

Source hierarchy is not absolute. An official statement can be self-interested or incomplete. Explain what the source establishes and what it does not establish.

### 4.5 Corroboration

For a major or contested claim, seek a primary source or independent corroboration. Two publications repeating the same original report are not automatically two independent confirmations. Preserve source relationships where possible.

If sources disagree:

- Keep both positions.
- Record the dates and exact disagreement.
- Do not resolve the disagreement by choosing the more dramatic version.
- Use cautious language or exclude the disputed point.

### 4.6 Facts versus interpretation

The script must distinguish:

- Confirmed facts.
- Reported claims.
- Allegations.
- Rumours.
- Expert interpretation.
- The channel's own analysis.
- Predictions about what may happen next.

Never write an opinion or prediction as if it were confirmed news. For stock and financial stories, report price movement with the exchange, currency, time/date and source. Do not give buy/sell instructions or imply guaranteed returns.

### 4.7 Evidence graph

Connect facts into a story, not a fact dump. Model relationships such as:

- `supports`
- `contradicts`
- `explains`
- `caused_by` (only where evidence supports causation)
- `happened_after`
- `changes_previous_understanding`
- `provides_context_for`

Do not confuse correlation, sequence and causation.

---

## 5. Story design and scriptwriting

### 5.1 Story-first, not headline-first

A script must have one central question and one central answer. Every section must advance that answer.

The long video should normally follow this flexible structure:

| Section | Approximate time | Job |
|---|---:|---|
| Hook | 0–8 sec | Make a specific, evidence-backed promise |
| Context | 8–25 sec | Explain why the viewer should care now |
| Development | 25–85 sec | Reveal the most important facts in a logical order |
| Deeper explanation | 85–145 sec | Explain the surprising implication, comparison or conflict |
| Payoff | 145–170 sec | Answer the opening question or reveal the strongest insight |
| What's next | Final 10–20 sec | Explain what to watch for and end cleanly |

Adjust timing to the story. These are pacing guides, not mandatory timestamps.

### 5.2 Hook requirements

A hook must:

- Begin with the most relevant famous person, company, film, product or event when that helps the story.
- Contain a verified fresh detail or a strong, answerable question.
- Be understandable without prior knowledge.
- Match the title and thumbnail promise.
- Avoid generic introductions such as “Hello everyone” and “Today we are going to talk about”.
- Avoid fabricated exclusivity such as “nobody knows”, “secret revealed” or “the internet is shocked”.
- Avoid promising a twist that the research cannot deliver.

A named famous face is not mandatory when it is irrelevant to the story. Relevance and accuracy beat a formula.

### 5.3 Retention without manipulation

Create a meaningful development, new question, comparison, reveal or visual explanation at natural intervals. As a starting writing check, review the script every 10–15 seconds and ask whether the viewer has received a new reason to continue. Do not force an artificial cliffhanger into every sentence.

The script must:

- Remove repeated facts.
- Explain why each important fact matters.
- Keep the context short.
- Use transitions that connect ideas rather than filler phrases.
- Put the most important evidence early enough that the video does not hide its value.
- Deliver the promised payoff.
- End with a real next development or meaningful open question, not an empty “stay tuned”.

### 5.4 Retention review agent

After the first script draft, run a separate review pass. It should flag:

- Weak or generic opening.
- Repeated information.
- Sections that merely restate a source.
- Long background explanations.
- Unsupported dramatic language.
- The strongest fact appearing too late.
- A twist that is not a real twist.
- Missing payoff.
- Any sentence that does not advance the story.

The retention reviewer may recommend cuts or reorderings. It must not invent facts. Any new factual statement must return to research and fact-checking.

### 5.5 Script data

Each script line should contain:

- Stable line ID.
- Spoken text.
- Section name.
- Linked fact IDs.
- Delivery/emotion label.
- Optional pause and emphasis instructions.
- Visual intent.
- On-screen text.
- Pronunciation overrides.
- Target duration estimate.

Do not create timestamps by guesswork. Actual timestamps are generated from the produced audio and alignment stage.

### 5.6 Independent Shorts

Do not create the Short by blindly cutting the long video. Write it as a separate story around one central idea.

Suggested structure:

| Time | Purpose |
|---|---|
| 0–2 sec | Specific hook |
| 2–10 sec | Reveal the unusual fact or question |
| 10–30 sec | Explain why it matters |
| 30–48 sec | Deliver the surprising implication or answer |
| 48–59 sec | Memorable ending or next development |

A Short must stand alone. It must not require the long video to make sense. Check that it stays under 60 seconds after actual voice generation, not just script word counting.

---

## 6. English and Hindi/Hinglish localization

### 6.1 Hindi must be adapted, not literally translated

Write the English story first, establish the facts and intended meaning, then create a culturally natural Hindi/Hinglish adaptation. Preserve the story's factual meaning and emotional effect, not English sentence order.

Preferred language style:

- Natural contemporary Indian Hinglish.
- Common words such as “box office”, “theatres”, “headlines”, “release”, “budget”, “shares” and “trailer” where viewers naturally use them.
- Clear Hindi grammar and easy spoken phrasing.
- No unnecessarily formal or textbook Hindi.
- Avoid forced slang and excessive English.
- Keep names, dates, currencies, figures and factual qualifications unchanged.

### 6.2 Localized factual QA

The Hindi version must be checked against the approved facts and English meaning. Verify:

- No number or date changed.
- No uncertainty became certainty.
- No rumour became a confirmed statement.
- No source attribution disappeared.
- No key qualification was omitted.
- No sentence became misleading during localization.

The Hindi adaptation is its own script and must receive its own audio, timing, subtitle and visual QA.

---

## 7. Local audio system — improve what already exists

### 7.1 Do not replace the local model

The existing local model is the voice provider. First inspect the exact model, runtime, hardware needs, input limits, output sample rate, language support, voice controls and current quality. Do not assume it supports emotion, SSML, pitch, speed or streaming unless the current implementation proves that it does.

Build a stable adapter around the existing local voice engine so the rest of the video pipeline does not depend on its internal implementation. Do not add a paid or cloud TTS fallback.

### 7.2 Make the script easier for the local voice model to speak

Before synthesis:

- Expand abbreviations when the model reads them badly.
- Normalize currency and large numbers into natural spoken forms.
- Add pronunciation overrides for actors, film titles, characters, companies and technical terms.
- Split narration at natural sentence/paragraph boundaries.
- Avoid huge single synthesis requests if they cause unstable output.
- Avoid splitting every sentence into tiny clips if this creates choppy joins.
- Keep a line-to-audio mapping so errors can be regenerated selectively.

Use the provider's real supported controls only. If it cannot express emotion directly, use punctuation, sentence structure, paragraph chunking and audio editing to improve delivery. Do not invent unsupported parameters.

### 7.3 Voice style

Create a consistent, recognizable Daily Brief presenter voice. The delivery should feel energetic and conversational, not like an exaggerated advertisement or robotic headline reader.

Suggested delivery intentions:

- Hook: direct, alert, lively.
- Context: calm and conversational.
- Important fact: clear and deliberate.
- Surprise: emphasis without shouting.
- Twist/payoff: slightly slower and controlled.
- Sign-off: concise and confident.

Keep the English voice consistent across English videos and the Hindi voice consistent across Hindi videos, as supported by the current local model. Do not create an entirely different voice for every story.

### 7.4 Pronunciation dictionaries

Maintain separate dictionaries for English and Hindi/Hinglish. Add words only when testing reveals a pronunciation issue. Each entry should store the displayed form, spoken form, language/context, and a test phrase. Do not silently alter factual spelling or names in the visible script.

### 7.5 Audio quality assurance

Use local, CPU-compatible tools already installed where possible. Audio QA should check:

- Audio file exists and is decodable.
- Correct language and expected duration.
- No clipping or severe distortion.
- No accidental silence or truncated sentence.
- No duplicate/repeated line.
- No unexpected volume jump between chunks.
- No awkward gaps caused by stitching.
- Voice remains intelligible over music and sound effects.
- Music dips appropriately under narration.
- Sound effects do not obscure important words.
- Final loudness and true peak are measured and recorded.

The existing target of approximately -14 LUFS may be retained as a starting project target, but do not treat one loudness number as a guarantee of platform compliance or perceived quality. Measure integrated loudness and true peak using the actual final mix, then verify by listening.

If a local speech-to-text model such as the current Whisper installation is available, use it as an aid to compare the rendered audio with the intended script. It is not an infallible judge. Flag low-confidence mismatches for review rather than automatically changing correct text to match a recognition error.

### 7.6 Preview before full render

Generate a quick audio preview for:

- The hook.
- One representative normal paragraph.
- The most important reveal or twist.
- The English and Hindi versions.

The preview must use the actual local model and the final intended settings. Allow the user to regenerate only selected lines or paragraphs.

---

## 8. 2D visuals and mascot animation — CPU-first

### 8.1 Explicitly out of scope

Do not build 3D characters, 3D environments, Blender scenes, 3D camera moves, volumetric effects, GPU particle systems or high-cost generative video workflows.

### 8.2 Keep the existing 2D mascot

Use the current mascot assets and animation system. Prefer lightweight 2D methods already present in the repository:

- SVG or transparent PNG assets.
- CSS transforms and keyframes.
- Existing HTML/canvas animation.
- Simple sprite sheets or expression swaps.
- Basic mouth states if current assets support them.
- Small squash/stretch, bounce, blink, look direction and reaction movements.

The mascot should remain present, but must not cover important facts, faces, charts or source attribution. It can move to a safe position depending on scene layout.

### 8.3 Visual direction by story type

Use the existing templates and add styles only where needed. Maintain recognisable channel branding, but vary the composition according to the story.

Suggested mappings:

| Story type | Visual language |
|---|---|
| Movie / entertainment | Cinematic editorial layout, marquee, faceoff, trailer-inspired 2D graphics |
| Box office | Ticket/receipt motifs, comparison bars, market-style counters |
| Stocks / company news | Clean trading-dashboard language, price movement chart, company facts |
| Technology / AI | Product-led diagrams, interface-style panels, simple process graphics |
| Celebrity / public figure | Portrait-led layout, timeline, role/profile cards |
| Breaking development | Newsroom / bulletin layout with strong date and source context |
| Comparison / debate | Split screen, side-by-side facts, clear labels |

Do not use the same layout for every line. The system should choose visuals based on the narration and evidence.

### 8.4 Visual storyboard

For each narration line or scene, define:

- Scene ID and line IDs.
- Visual purpose.
- Primary asset or generated original graphic.
- On-screen text.
- Motion type.
- Mascot position/reaction.
- Transition.
- Start/end timing after audio alignment.
- Source credit if an external asset is used.

Use a visual only if it helps the viewer understand or feel the story. Do not place a random celebrity photograph behind unrelated narration.

### 8.5 CPU rendering rules

- Keep the existing browser-frame capture and FFmpeg process if it is stable.
- Render serially; no concurrent render jobs.
- Benchmark one worker versus two workers on the actual laptop. Use the fastest reliable option that does not make the machine unusable or cause memory pressure.
- Do not assume more workers make CPU rendering faster; benchmark.
- Reuse cached images, fonts, audio, graphics and intermediate files.
- Avoid regenerating assets when only a title, thumbnail or one scene changed.
- Create a low-resolution/short preview before a full-quality render.
- Use software encoding settings suitable for the laptop; benchmark sensible FFmpeg presets instead of defaulting to maximum compression effort.
- Prefer 1080p final output only if the current laptop can complete it reliably. Keep a configurable 720p fallback.
- Keep frame rate consistent and avoid unnecessary high frame rates. Use the current project's tested frame rate unless QA shows a problem.
- Record render time, average frame rate, peak memory and failure reason.

Do not start local TTS generation, heavy transcription and full rendering simultaneously. The resource manager should avoid CPU/RAM overload.

---

## 9. Images, music, sound effects and copyright controls

### 9.1 Image and footage policy

The current policy is to use openly licensed images, primarily from sources such as Wikimedia Commons, with a minimum source resolution appropriate to the scene (the current 800 px width rule may be retained where it makes sense).

For every asset, record:

- Asset ID.
- Local path.
- Original source URL.
- Creator/author.
- Title, if available.
- Licence name and version.
- Whether commercial reuse is permitted.
- Whether attribution is required and exact attribution text.
- Retrieval date.
- Whether the asset was modified.
- Intended scene IDs.

Do not infer that “publicly visible” means “free to reuse.” Do not infer that a photo is Creative Commons because it appears on Wikimedia or another hosting platform; inspect the specific file's licence.

Avoid relying on movie posters, copyrighted movie stills, trailers, celebrity photographs from random sites or screenshots from other channels unless the specific use is cleared and the project has recorded the basis. Prefer licensed portraits, official press assets only where their terms permit reuse, public-domain material, and original graphics.

### 9.2 When an image cannot be found

Do not choose an unrelated image to fill the slot. Instead:

1. Search a second suitable open source.
2. Try a wider but still accurate visual search.
3. Create an original 2D illustration, chart, timeline, map or typographic scene.
4. If none works, mark `IMAGE CHECK` and pause or use a clearly neutral branded graphic.

### 9.3 Music and sound effects

Use existing locally stored music/SFX only when their licence and intended use are documented. YouTube Audio Library may be used when the track's actual licence terms are checked. Do not assume “royalty-free” means unrestricted or that attribution is unnecessary.

Keep a local asset register for every music and SFX file, including source and licence. Maintain a clean no-music fallback.

### 9.4 Originality and reused-content risk

Automation and templates are production tools, not the content's value. Every video must add original explanation, synthesis, editorial judgement, context or a distinctive visual story. Do not produce a mechanically repeated script that merely reads news articles aloud. Do not copy article phrasing or rebuild another creator's video scene-for-scene.

The system must make the distinctive value of each video visible in the story itself: a new question, a meaningful comparison, verified context, original explanation or a clear analysis.

No workflow can guarantee freedom from copyright claims or guarantee monetization. Follow the exact licence and platform rules, and flag uncertain assets for manual review.

---

## 10. Editing, timing and synchronization

### 10.1 Audio-led timeline

The final narration is the timing source. Generate audio first, then align words/lines, scene changes, captions, sound effects and visual emphasis to actual audio timestamps. Do not rely only on estimated script word counts.

### 10.2 Text on screen

- Show one key idea at a time.
- Use short phrases, not full paragraphs.
- Ensure the text can be read on a phone.
- Use a safe area for both 16:9 and 9:16.
- Match the spoken fact and spelling.
- Do not show a number before it is spoken if doing so would spoil the sequence unnecessarily.
- Do not allow captions to collide with the mascot or important visual content.

### 10.3 Sound design

Place whooshes, clicks, hits and transitions at meaningful story moments. Avoid adding a sound effect to every sentence. Reuse a restrained sound palette to build brand identity. The narration always takes priority.

### 10.4 Separate layout logic for long and vertical outputs

Do not simply crop 16:9 scenes to 9:16. Generate a vertical composition with its own positions, font sizes, image crops, mascot placement and chart layout. Keep important faces and text within the centre-safe region.

---

## 11. Titles, thumbnails and upload packaging

### 11.1 Packaging is part of the story

Generate several title directions, but ensure each is true and clearly describes the video's payoff. Useful directions include:

- Curiosity around a real unanswered question.
- A surprising but verified contrast.
- A specific consequence.
- A comparison.
- A clear explanation of why something matters.

Do not use fake urgency, false claims, “secret” language without evidence, misleading faces, fake quotes or numbers not explained in the video.

### 11.2 Titles

Generate 3–5 distinct title options. Keep the main promise easy to understand. Avoid overly long titles and repeated generic phrases. Do not assume that tags are a major discovery lever; put most effort into the topic, title, thumbnail and opening. Tags can be used for relevant terms and common spelling variants, not as a substitute for a good video.

### 11.3 Thumbnails

Generate 2–3 thumbnail concepts using available licensed assets and original 2D graphics. Do not use paid image-generation APIs or cloud image services. Build with the current renderer or local image tooling.

Thumbnail QA:

- One primary visual idea.
- Strong readability at phone size.
- Minimal text.
- Clear contrast.
- Accurate subject and context.
- No false visual implication.
- Consistent channel identity.
- No essential detail near crop edges.

### 11.4 Upload kit

For each of the four outputs create:

- Final title options and recommended title.
- Thumbnail file and alternate concepts.
- Description with original summary, ending with one short "Image credits" block: asset attribution only, in the description. News sources are never named in the description, on screen or in narration (owner's rule, 2026-12-19); they stay in the run's facts.json and the kit's `sources[]` for the record.
- Relevant hashtags.
- Relevant tags, without keyword stuffing.
- Pinned-comment suggestion where useful.
- Suggested filename.
- Format, duration and language metadata.
- Claims that need final human attention.

Never upload automatically: uploads happen only through `video-maker publish` after the owner approves the run (see constraint 6 and docs/publishing-setup.md).

---

## 12. Three operating modes

The user must be able to change the amount of automation per run.

### 12.1 AUTO mode

Input: one topic or a daily discovery request.

The system automatically discovers angles, selects the strongest evidence-backed angle, researches, fact-checks, writes English and Hindi scripts, generates local audio, selects/creates visuals, renders all four outputs, performs QA and builds the upload kit.

AUTO mode does not mean “ignore problems.” It may continue through low-risk stages, but must stop when:

- A central fact is disputed or unsupported.
- A major asset's licence is unknown.
- The local voice engine fails or produces an unusable voice track.
- The script does not meet the novelty/editorial bar.
- The video has a technical QA failure.
- A manual decision is required to avoid a misleading or harmful output.

AUTO mode never publishes.

### 12.2 ASSISTED mode

The system performs discovery and research, then pauses for the user to approve the selected angle and script. Once approved, it completes the remaining stages automatically and pauses on serious QA warnings.

This should be the default when the user has not specified a mode.

### 12.3 MANUAL mode

Every stage is independently runnable. The user can edit JSON/Markdown files, replace assets, choose a different angle, regenerate selected voice lines, change a template, render one language/format, run QA and rebuild only affected outputs.

### 12.4 Manual overrides must survive reruns

Track manual edits explicitly. An automatic rerun must not overwrite a manually selected image, edited script line, approved story angle or chosen thumbnail without asking. Store override records and distinguish generated values from user-approved values.

---

## 13. Proposed agent responsibilities

The current project already has seven helper agents. Inspect their real prompts and responsibilities first. Keep useful agents and map them to the responsibilities below rather than creating a large number of agents for its own sake.

Suggested logical roles:

| Role | Responsibility | Must not do |
|---|---|---|
| 1. Editorial scout | Trend discovery, topic fit, 3–5 candidate angles | Treat popularity as proof of novelty |
| 2. Knowledge-gap researcher | Coverage sample, known-vs-new estimate, saturation analysis | Claim universal uniqueness from a small sample |
| 3. Research and fact-check | Dated facts, sources, corroboration, contradictions | Invent sources or silently resolve conflicts |
| 4. Story/script editor | Central question, English story, hook, pacing, retention review | Add facts not in the approved evidence set |
| 5. Hindi adapter | Natural Hindi/Hinglish adaptation and factual parity | Literal translation that changes meaning |
| 6. Production director | Visual plan, existing local audio pipeline instructions, scene structure and packaging | Require GPU, 3D or paid external services |
| 7. QA and performance reviewer | Editorial, factual, audio, visual QA and post-publish learning | Mark failed or untested outputs as passed |

The actual local TTS, FFmpeg, frame rendering, file validation, JSON schema checking, duration checks and image metadata checks should be deterministic scripts wherever possible, not additional AI agents.

Use Claude subagents only where work is genuinely independent or benefits from isolated context. Do not spawn multiple agents to perform the same research or rewrite the same file. Limit parallel work to independent discovery/research or asset tasks. Keep rendering and resource-heavy local operations serial.

---

## 14. Run-folder architecture and durable state

Continue the existing convention:

`~/Videos/<topic>-<date>/`

The actual existing folder structure takes precedence until the repository has been audited. The target structure is:

```text
<topic>-<date>/
├── input.json
├── topics.json
├── knowledge-gap.json
├── facts.json
├── fact-check.json
├── story.json
├── script/
│   ├── en-long.md
│   ├── en-short.md
│   ├── hi-long.md
│   └── hi-short.md
├── brief/
├── assets/
│   ├── images/
│   ├── graphics/
│   ├── needs.json
│   └── credits.json
├── voice/
│   ├── en/
│   ├── hi/
│   ├── alignment/
│   └── qa.json
├── timeline/
├── en/
│   └── video.mp4
├── en-short/
│   └── video.mp4
├── hi/
│   └── video.mp4
├── hi-short/
│   └── video.mp4
├── thumbnails/
├── upload/
│   ├── en-long.json
│   ├── en-short.json
│   ├── hi-long.json
│   └── hi-short.json
├── qa/
│   ├── editorial.md
│   ├── factual.md
│   ├── audio.md
│   ├── visual.md
│   └── report.md
├── manual-overrides.json
├── run-state.json
└── run-log.md
```

Do not move or rename the current project folders before checking references and scripts. Migrate gradually and preserve backward compatibility.

### 14.1 Stage state

Each stage should record:

- Status: `pending`, `running`, `completed`, `warning`, `failed`, `interrupted`, `skipped`.
- Started and completed timestamps.
- Input hash and output hashes.
- Tool/agent/version used.
- Retry count.
- Error summary.
- Dependencies.
- Whether the result contains a manual override.

### 14.2 Dependency invalidation

Use dependency-aware regeneration:

- Topic/angle change invalidates research and everything downstream.
- Fact change invalidates story/script and downstream production.
- Script change invalidates affected language audio, alignment, timeline and renders.
- Pronunciation dictionary change invalidates only affected voice tracks and their downstream timing/rendering.
- One image replacement invalidates only the relevant scene/timeline/render outputs.
- Thumbnail-only change must not regenerate narration or video.
- Description-only change must not rerender video.

### 14.3 Reliability

Implement:

- Atomic writes for important JSON/state files.
- Safe file locks for the serial render queue.
- Idempotent stage commands.
- Resume from last valid checkpoint.
- Clear partial-output handling.
- Output validation before marking a stage complete.
- Run logs that explain what happened.
- No automatic deletion of prior successful outputs.

---

## 15. CLI and manual commands

These are desired command concepts. Adapt them to the existing `node bin/video-maker` command rather than introducing a second conflicting CLI.

```bash
video new "Dune: Part Three" --language both --formats all
video run "Dune: Part Three" --mode auto
video run "Dune: Part Three" --mode assisted
video discover
video research
video angles
video select-angle 2
video write
video review
video approve-script
video voice
video audio-preview
video audio-check
video assets
video replace-image 4 ./replacement.jpg
video render --format en
video render --format en-short
video render --format hi
video render --format hi-short
video render --format all
video qa
video package
video resume
video status
video analytics
video learn
```

If the actual CLI uses a different syntax, retain that syntax and provide equivalent subcommands. Do not break existing commands without a migration path.

### 15.1 Useful manual workflows

**Only research a topic:**

```bash
video new "Topic name"
video discover
video research
video status
```

**Edit script and only regenerate affected outputs:**

```bash
video write
video review
video voice --language en
video render --format en
video qa --format en
```

**Replace one picture:**

```bash
video replace-image 4 ./replacement.jpg
video render --format en
video qa --format en
```

**Resume an interrupted job:**

```bash
video status
video resume
```

These examples are interface targets, not a demand to abandon the existing CLI.

---

## 16. Final QA and release gates

A final video is not complete just because FFmpeg created an MP4.

### 16.1 Editorial QA

- Is the angle meaningfully different from the common coverage sample?
- Is the opening compelling and factually supported?
- Does the story have one clear central question?
- Is the useful information delivered early?
- Are repeated facts removed?
- Does the video deliver its title/thumbnail promise?
- Is the ending satisfying?
- Does each language sound natural?
- Does the Short stand alone?

### 16.2 Factual QA

- Every important factual claim maps to at least one fact ID.
- Important and contested claims have suitable evidence.
- Event dates are not confused with publication dates.
- Figures, currencies, names, titles and units are correct.
- Rumours and allegations are labelled accurately.
- Uncertainty is preserved in both languages.
- No unsupported causation or prediction is presented as fact.
- Source links are present and accessible where possible.

### 16.3 Audio QA

- Correct language and voice.
- No missing, repeated or clipped lines.
- Pronunciation is acceptable.
- No harsh joins or unexpected gaps.
- Music/SFX do not mask narration.
- Loudness and true peak are measured.
- Audio duration and timeline duration match.

### 16.4 Visual QA

- Correct aspect ratio and resolution.
- Relevant image/graphic for each scene.
- No unlicensed or unknown-licence assets.
- No missing-image placeholders in final output.
- No overlapping or unreadable text.
- Mascot does not obscure important content.
- No black/frozen frames or unintended empty scenes.
- On-screen figures match the verified facts.
- Text and transitions follow the actual narration.
- Vertical composition is designed for 9:16, not merely cropped.

### 16.5 Technical QA

- File opens and decodes to completion.
- Expected duration is within configured tolerances.
- Video and audio streams are present.
- Correct dimensions, frame rate and codec.
- No unintended silent ending or truncated audio.
- No unexplained black frames.
- Output filename and language/format folder are correct.
- All four outputs are present when all four were requested.

### 16.6 QA states

Use:

- `PASS`: all required checks passed.
- `WARNING`: a non-blocking issue needs user awareness.
- `FAIL`: fix before packaging as ready.
- `REVIEW`: human judgement required.

Do not convert `WARNING`, `FAIL` or `REVIEW` to `PASS` automatically. Do not claim that an output was visually or audibly inspected unless the relevant inspection actually occurred.

---

## 17. Performance learning without paid services

Performance analytics should improve editorial decisions over time, but must not become a new paid-service dependency.

### 17.1 Phase one: manual YouTube Studio exports

Start with the simplest reliable workflow: allow the user to export or enter YouTube Studio metrics and import CSV files into the run/channel history. This avoids requiring API credentials during the first implementation.

### 17.2 Optional free official API integration

Later, evaluate the official YouTube Data API and YouTube Analytics API. They require project setup and channel authorization; they should remain optional. Check current quotas, available metrics, scopes and report limitations before coding. Do not assume every desired metric is available through the API or in every account. If unavailable, mark it unavailable and preserve CSV/manual import.

### 17.3 Metrics to learn from

For long videos, track when available:

- Impressions.
- Impressions click-through rate.
- Views.
- Average view duration.
- Average percentage viewed.
- Watch time.
- Audience retention curve or key retention moments.
- Subscribers gained.
- Traffic source.
- Shares and comments.

For Shorts, track when available:

- Views and engaged views.
- Viewed versus swiped away / stayed-to-watch metric where shown.
- Average view duration.
- Average percentage viewed.
- Likes, comments, shares and subscribers gained.

Track the date range and data retrieval date. Do not compare a 24-hour result with a 30-day result as if they were equivalent.

### 17.4 Compare like with like

Compare:

- Long video with long video of similar duration.
- Short with Short.
- English with English and Hindi with Hindi, while also studying cross-language differences.
- Similar topic categories where possible.
- Videos at comparable time-since-publication windows.

Avoid simplistic conclusions from small samples. Use median and ranges, not just one winning video's metrics.

### 17.5 What the performance analyst should recommend

Examples:

- Which opening styles retain viewers better for this channel?
- Which story categories attract relevant new viewers?
- Where do viewers consistently leave?
- Which sections create rewatch spikes?
- Are titles attracting the right audience?
- Does a particular template or voice style work better in one language?
- Are Shorts leading viewers to the channel or merely generating isolated views?

Treat these as hypotheses. Recommend controlled experiments and record the result. Do not claim a title caused more views if several variables changed together.

---

## 18. CPU and laptop resource management

The system must protect the user's laptop and remain usable during production.

### 18.1 Resource profile

At startup, record:

- CPU model and logical cores.
- Available RAM.
- Free disk space.
- Installed Node, Python, FFmpeg and browser versions.
- Local audio model/runtime and expected memory use.
- Current renderer worker settings.

Do not require a GPU check other than confirming that no GPU is needed.

### 18.2 Resource scheduling

Use a simple job scheduler:

- Research and writing can run while lightweight file checks run.
- Local TTS runs with limited parallelism and should not overlap with a heavy render unless benchmarks show the laptop can handle it.
- Browser frame capture and FFmpeg rendering are serial.
- Do not run two full video renders concurrently.
- Avoid parallel agents that all launch browsers or heavy subprocesses at once.
- Respect free disk space before downloading or rendering.

### 18.3 Render strategy

1. Generate scripts and audio.
2. Generate/collect assets.
3. Build a short low-resolution preview.
4. Inspect the preview.
5. Render one final format at a time.
6. Validate output before starting the next format.
7. Reuse cached scene assets and unchanged intermediate data.

Benchmark 1 versus 2 browser workers on the user's actual laptop. Retain 2 only if reliable and faster. Do not assume the previous measured 3–6 frames/second remains true after code or system changes.

### 18.4 Disk management

Keep source inputs, final outputs and the latest useful intermediates. Provide a report of large temporary files. Never delete previous successful renders automatically. Any cleanup command must show what will be removed and require explicit confirmation.

---

## 19. Suggested implementation phases

Implement incrementally. Existing working features must continue to work between phases.

### Phase 0 — Repository audit and baseline

- Inspect the complete repository, branches and current uncommitted changes.
- Read current agent prompts and skills.
- Inspect the actual local voice model and renderer.
- Inspect existing Dune and recent run folders, including `PENDING.md` and QA reports if present.
- Record current end-to-end timings and hardware assumptions.
- Identify duplicate agents and fragile scripts.
- Run the existing tests and a small baseline render if safe.
- Write a current-state architecture report and migration plan.

**Do not modify production code in this phase.**

### Phase 1 — Novelty and knowledge-gap engine

- Add previous-topic memory/search.
- Add coverage-sample capture.
- Add known/new/underreported classifications.
- Add saturation penalty and configurable score.
- Add hard rejection rules.
- Produce a useful 3–5 angle report.
- Test with known overcovered topics and genuinely new developments.

**Acceptance:** The system can explain why an angle is worth making and can reject an overcovered angle even when the topic is popular.

### Phase 2 — Research and evidence quality

- Improve source metadata.
- Separate event date, publication date, update date and retrieval date.
- Add fact status and corroboration.
- Add contradiction handling.
- Add evidence graph.
- Link every script claim to fact IDs.

**Acceptance:** No important script claim is untraceable to evidence; disputed information remains marked as disputed.

### Phase 3 — Story and script quality

- Add story strategist.
- Add retention review pass.
- Improve hook and payoff checks.
- Generate independent Shorts.
- Add English/Hindi factual parity tests.

**Acceptance:** A reviewer can identify the one central question, new value and payoff in every script.

### Phase 4 — Existing local audio improvement

- Wrap current local voice model with an adapter.
- Add pronunciation dictionaries.
- Add script normalization and paragraph chunking.
- Add audio preview and selective regeneration.
- Add local audio QA and alignment verification.
- Benchmark CPU time and RAM.

**Acceptance:** No paid or cloud TTS required; the voice remains consistent; one bad line can be regenerated without recreating every audio file.

### Phase 5 — CPU-first 2D visual and rendering improvement

- Preserve existing 2D mascot and templates.
- Improve scene-specific visual selection.
- Strengthen image licence validation and credits.
- Add original 2D graphic fallback.
- Improve independent 9:16 composition.
- Add preview rendering and asset caching.
- Benchmark worker count and render time.

**Acceptance:** All four formats can be rendered without GPU or 3D dependencies, and no image is inserted without a recorded rights/source status.

### Phase 6 — Orchestration and manual overrides

- Add reliable stage state and dependency invalidation.
- Add run locking and resume.
- Add AUTO, ASSISTED and MANUAL modes.
- Preserve manual edits across reruns.
- Add CLI parity for every stage.

**Acceptance:** An interrupted run resumes safely; editing one image does not regenerate the entire project; every stage can be run manually.

### Phase 7 — QA and upload packaging

- Separate editorial, fact, audio, visual and technical QA.
- Add PASS/WARNING/FAIL/REVIEW.
- Add four upload kits and credit validation.
- Upload only on the owner's explicit per-run approval (review page, `approve`, `publish`).

**Acceptance:** A complete run cannot be marked ready while a blocking QA issue remains.

### Phase 8 — Analytics learning

- Begin with CSV/manual import.
- Add optional official API integration only after checking current requirements.
- Build like-for-like comparisons.
- Generate evidence-based recommendations.

**Acceptance:** The system learns from actual channel metrics without requiring a paid analytics provider.

---

## 20. Tests and evaluation set

Do not evaluate the system only on a new topic. Build a repeatable test set from previous runs and known examples.

Include:

1. A highly overcovered topic where the system should reject the obvious headline angle.
2. A popular topic with a genuinely new, verified development.
3. A topic with conflicting reports that must be flagged.
4. A story with an old article date but a much older event date.
5. A story with only rumours and weak sources.
6. A financial story where figures and timestamps must be exact.
7. A Hindi adaptation test containing names, currencies, numbers and uncertainty.
8. A local TTS pronunciation test with difficult actor/company names.
9. A 16:9 render test.
10. A 9:16 render test.
11. An interrupted-render recovery test.
12. A manual image replacement test.
13. A script edit that invalidates only dependent outputs.
14. A thumbnail-only change that does not rerender the video.

Use human review to label whether each proposed angle is genuinely interesting and whether the script has a real payoff. Store the review outcomes to calibrate scoring.

---

## 21. Definition of done

The upgrade is not complete merely because a new agent or command exists.

The project is ready when:

- One topic can be entered through one command.
- The system generates and ranks multiple angles.
- It can reject repetitive or overcovered angles with an explanation.
- The accepted angle is backed by dated, traceable evidence.
- Event dates and publication dates are distinguished.
- Scripts have a clear hook, story, payoff and next step.
- The Hindi version sounds natural and preserves facts.
- The current local voice model generates both languages without cloud TTS.
- Audio can be previewed and selectively regenerated.
- The mascot and visual system remain 2D.
- Four target outputs can be generated on CPU.
- The render queue remains serial.
- Asset credits and licences are recorded.
- The video is checked for factual, editorial, audio, visual and technical quality.
- The upload package is complete.
- Uploading happens only after the owner's explicit per-run approval.
- Manual stage execution and overrides work.
- Interrupted jobs resume without losing completed work.
- Existing working functionality and recent template changes remain intact.
- Tests demonstrate the acceptance criteria.

---

## 22. Instructions to Claude Code: how to start

Claude Code must follow this order. Do not jump directly into a large refactor.

### First session: audit only

1. Confirm the repository root with `pwd` and inspect the working tree before making changes.
2. Read `CLAUDE.md`, all agent files, skills, scripts, config, tests and recent project notes.
3. Inspect the actual seven helper agents and map them to the roles in this document.
4. Inspect current local audio model code, model files/configuration, CPU/RAM assumptions and audio samples.
5. Inspect the existing browser capture, FFmpeg command, render concurrency and templates.
6. Inspect the current Dune run, the incomplete English date rerenders, `PENDING.md`, recent commits and recent run folders where available.
7. Identify all existing functionality that already satisfies this specification.
8. Identify gaps and risks with exact file paths and evidence from the repository.
9. Run relevant existing tests without destructive changes.
10. Do not start a long render during the audit unless a small controlled baseline test is necessary and the user has explicitly asked to run it.

Create or update these documents after the audit:

- `docs/CURRENT_ARCHITECTURE.md`
- `docs/UPGRADE_GAP_ANALYSIS.md`
- `docs/AGENT_MAP.md`
- `docs/DATA_CONTRACTS.md`
- `docs/IMPLEMENTATION_PLAN.md`
- `docs/CPU_RESOURCE_PROFILE.md`

Do not invent repository facts. Cite actual file paths, functions, commands and test outputs in these reports.

### Second session: implementation planning

Present the proposed phases, exact files likely to change, compatibility risks, test plan and estimated complexity. Reuse existing components wherever possible. Identify any feature that cannot be delivered under the no-GPU/no-paid-service/local-audio constraints and provide a compliant alternative.

### Later sessions: implementation

Implement one phase at a time. For each phase:

1. Create a short task checklist.
2. Make the smallest safe changes.
3. Add/update tests.
4. Run tests and record real results.
5. Run a small CPU smoke test where practical.
6. Update documentation and run state.
7. Review the diff for accidental deletions or unrelated changes.
8. Do not commit or push unless the user asks.

Use subagents only for genuinely independent work such as separate repository audits or source/agent prompt reviews. Do not let multiple agents edit the same files simultaneously. Do not launch multiple render jobs.

### Required Claude Code behaviour

- Inspect before editing; never assume old notes describe current code accurately.
- Do not replace the local voice model with a cloud service.
- Do not introduce a GPU or 3D dependency.
- Do not introduce paid subscriptions or APIs.
- Do not silently change target durations, dates, language, aspect ratios or visual identity.
- Do not remove existing templates or the mascot.
- Do not fabricate completed tests, rendered files or QA checks.
- Do not delete user data or previous successful runs.
- Do not overwrite manual edits with generated content.
- Prefer a working, incremental upgrade over a speculative rewrite.
- If an implementation choice is uncertain, inspect the repository and test the smallest option before choosing.

---

## 23. Success target

The intended daily workflow should eventually be this simple:

```bash
video run "Dune: Part Three" --mode auto
```

The user should receive:

- The selected story angle and evidence trail.
- English long script and Hindi/Hinglish long script.
- Independently written English and Hindi Shorts.
- Four locally generated voice tracks.
- Four synchronized 2D videos with the mascot host.
- Thumbnails and title options.
- Descriptions, tags, credits and pinned-comment suggestions.
- Editorial, factual, audio, visual and technical QA reports.
- A resumable run folder with every intermediate file.

The user must also be able to stop at any stage, inspect and edit the files, replace a picture, regenerate a voice line, choose a different angle or render only one of the four outputs.

**The real goal is not to maximize the number of generated videos. It is to maximize the number of genuinely worthwhile videos the system can produce consistently, with the hardware and free tools already available.**

---

## 24. Official references to re-check during implementation

These are reference points, not dependencies. Claude Code should re-open the current official pages before implementing platform-specific details because APIs and policies can change.

- YouTube guidance on appeal, engagement, satisfaction, titles, thumbnails and hooks: https://support.google.com/youtube/answer/16559650
- YouTube channel monetization policies, including inauthentic/repetitive and reused content: https://support.google.com/youtube/answer/1311392
- YouTube copyright overview: https://support.google.com/youtube/answer/2797466
- YouTube licence types and attribution: https://support.google.com/youtube/answer/2797468
- YouTube Analytics API metrics: https://developers.google.com/youtube/analytics/metrics
- YouTube Analytics API overview: https://developers.google.com/youtube/analytics
- YouTube Data API quota documentation: https://developers.google.com/youtube/data/determine_quota_cost
- Claude prompting and agentic workflow guidance: https://docs.anthropic.com/en/docs/build-with-claude/prompt-engineering/prompt-templates-and-variables

Platform guidance is not a guarantee of reach, copyright safety or monetization. Confirm the current rules and the actual licence for every asset and service used.
