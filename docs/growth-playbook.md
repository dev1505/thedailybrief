# Growth playbook: decide with numbers, for every film

A good film is half of it. The other half: the topic, the first 30 seconds, title and cover, tags, and when it goes out.
Numbers live in `~/Videos/_learning/` (not in this repo). First review: 30 Dec 2026, channel 15 days old, 62 videos.

## Before a film

1. `bin/publish timesheet`: what went out last, what is coming, the next free times. The film's `PUBLISH AT` lines come from here.
2. `bin/publish stats`: read "The opening" and "By topic group" in `my-videos.md`.
3. `bin/publish research "topic" --days 45`: does the topic carry small channels now? Ignore channels whose usual is under 100 views, they distort the "times".
4. `bin/publish tags "topic"`: hashtags, tags and real searches. Once for the film, once for a Short with its own subject.

## What the first review showed, and what we do

| Seen | Decision |
| --- | --- |
| Long videos: about 4 of 5 viewers are there at 5 s, under half at 25 s, 4 of 10 at 30 s. After 30 s the loss is slow | The first 30 seconds are the most important work of a film |
| Every film had the same middle: 20 s of hook, the name card, then 10-15 s explaining the film itself ("when the line moves…"). The story began at 0:40 | Hook up to 16 s. Card and welcome in one short line. `# WORKSPACE`, `# PREP`, `# BOARD` already tell the story. First chapter by 0:32. Gate check `open` |
| Shorts: everybody is there at 5 s, half at 15-20 s | The strongest picture or fact by second 8, and a new one by second 15. No set-up between them |
| Shorts bring 4 of 5 views; about 50 s was watched best | Keep 45-52 s. Longer only if every second is needed |
| Animal stories: fewest films, most new subscribers per view, watched longest. Bollywood: most views, few subscribers, nearly all from India | Main line: true stories with a heart (animals, people, comebacks; a space story counts when it is told as a rescue). Bollywood for real events only, as its own block of days |
| 16 long videos and 19 Shorts in one week, up to 7 in a day, six topic groups. The newest long videos outside Bollywood and animals got under 10 views | One film a week or two: 1 long, then its Shorts on the following days. 48 h between long videos, 24 h between Shorts, 48 h before another topic group |
| A third of the videos had no tags; the channel page still promised stock news | Tags and hashtags on every video; the channel page says what we make |
| Small channels that broke out: one big subject on the cover, 2-5 large words, a title that names a known thing and leaves one question open | See "Title and cover" |

Small samples, no proof of cause. Look again after 10 more films, change one thing at a time.

**Is mixing topics bad?** YouTube's Todd Beaupré (Creator Insider, 1 Sep 2026): the system does not look for one category per channel, but channels should be
lined up with audiences. So: not a penalty, but a viewer who came for a dog should find the next thing they like. That is why topics come in blocks.

## The owner's checklist (30 Dec 2026), for every film

| Point | How we do it |
| --- | --- |
| Packaging | Cover: strong contrast, one clear focus, few words that ADD to the title, never repeat it. (Older rule: the story must be clear from the cover alone. Both hold: name the person large, 3-6 strong words.) Title: open question or clear promise, always true |
| Test covers | Deliver up to three covers for the long film where the pictures allow it; the owner runs Studio's "Test & compare" |
| First 30 seconds | Show at once that this is the video they clicked, say what is at stake, no long channel intro |
| A new stimulus every 5-10 s | A new clip, place, real sound, large word or effect. Clips still stay 4 s or longer |
| Open loop | One question at the start, answered at the end; small answers on the way |
| Strong ending | No "in conclusion", no "that's it". The answer, then straight to the question or the full video |
| Comments | One easy question (A or B, a name, a yes or no) in the film and in the pinned comment. The owner answers and hearts comments in the first hours |
| Community posts | Text for one poll in `description.txt` when there is a gap between uploads |
| Shorts as a funnel | Every Short: "Related video" set to its full film (by hand in Studio) |
| Search | The words people type stand in the first half of the title and are spoken once |
| Binge | End screen, pinned comment and playlist lead to one fitting next video |
| After every upload | Look at the retention curve, note the seconds where people left, change that next time |

## Title and cover

- The known name in the first 40 characters (phones cut there), then the open question. Under 60 characters.
- The cover says something the title doesn't. One big subject, a face or eyes where there are any. Readable at 320 pixels wide: make it that small and look.
- Test in Studio (A/B, up to 3), it can't be done from here. Impressions and click rate are only in Studio > Analytics > Reach: ask the owner for that export now and then.

## Hashtags and tags

- **YouTube description:** 8-12 hashtags in the last line, all about the subject. The best three first: up to three are shown above the title. `#Shorts` last.
  No `#viral #trending #fyp`: YouTube asks for hashtags that are about the video, can remove a video for others, and ignores all of them above 60.
- **Tags field:** 18-25 tags, up to 500 characters: full names, other spellings, whole searches people type. YouTube says tags play a minimal role; title, cover and
  description matter more. So: always filled, never the thing that takes the time. No tag lists inside the description, that is against its spam rules.
- **Description:** the first two lines hold the main search words in a normal sentence.
- **Instagram** 5 hashtags, **Threads** 1 topic, **Facebook** 3-5.
- No year in hashtags or tags unless the owner asks for dates.

## After a film

Two or three days later (analytics lag that long): `bin/publish stats`. Open the video at the listed seconds: what was on screen, what was said? Write one lesson in
`~/Videos/_learning/next-script-notes.md`. A new topic word goes into `~/Videos/_learning/lanes.txt`.

## Check the potential first (owner, 30 December 2026: "no random posting")

Before a film is made, and again before it is posted: the numbers of similar videos of the last days, small channels (under 20,000 subscribers) apart.
Show the owner: median, best, how old the wave is, our own median for that topic group, and a plain yes or no. Never call a posting time or gap a rule without numbers.

- Speed decides. Salman birthday Shorts by age: posted 3-4 days ago median 27,000 views, 2-3 days 10,000, 1-2 days 3,300, last day 1,400 (the most-viewed search results; older ones also had longer to collect views). News Short within 24 hours of the event.
- The Short is the test, the long follows if it works. Long videos of channels under 10,000 subscribers on this topic: median 23 views. Ours: 78.
- The gap between long and Short made no visible difference on our channel (3 minutes to 2 hours: 979 to 1,897 views).
- Our nine KING Shorts: median 1,205. AI, science and space Shorts of the same days: 59 to 171.

### Measure it fairly (31 December 2026)

- **Never quote odds from a list sorted by views.** Search with `order=date` in narrow time windows, keep channels under 10,000 subscribers and videos up to 75 s, then give
  the median and the share over 1,000 and 10,000. Sorted by views, the 12 grapes looked like 2,400 views; the fair sample of last New Year's Eve said about 1,070.
- `order=date` returns the last 50 of a window: a 3-hour window really shows its last hour.
- **Hour (KING Shorts, 26-27 Dec, a weekend):** 8-9 PM IST median 2,812, 23 % over 10,000 (53 Shorts); 5-6 PM 1,297, 11 % (57). On 29-30 Dec (weekdays) no clear difference.
  8:30 PM IST stays our time; the topic matters more than the hour.
- **Angles die within days:** Aryan Khan in KING had 71 % over 10,000 on 27 Dec, 5 % on 30 Dec. Test the angle on yesterday's uploads, not on the week.
- **Topic, share over 10,000:** KING cut scenes 12 % (30 Dec: 4 of 17), KING in general 4-7 %, animal rescue 3 %, Salman 2 %, 12 grapes 2 %, New Year from space 0 %.
- Our own Shorts: 94 % of views from the Shorts feed, 59 % from India, most of them on the first day.

### Topics for a worldwide audience (measured 31 December 2026, 1:33 PM IST)

Newest-first samples, Shorts up to 90 s, 1 to 4 days old, channels under 10,000 subscribers: median views, share over 10,000.

- Avengers Doomsday 8,349, 40 % (many are 6-second film clips; 20-90 s and 1-2 days old: 1,762, 13 %; "ending explained" alone 1,196, 6 %). KING the same way: 1,570, 19 %; 1-2 days old 968, 4 %.
- Harry Potter's new Snape 1,329, 17 %. Clint Eastwood 1,301, 11 %. Plane facts 1,260, 13 % (only 16 videos). Eastwood's plane crash 862, 13 % (only 15).
- Dog rescue 469, 0 %. Chess 257, 8 %. Pope's puppy 111, 0 % (the big church channels take it). "Survived against all odds" 39, 0 %. "Mystery solved" 20, 0 %. A 99-year-old graduate 7.
- A known name plus a person nobody noticed beat the explainers in single cases: "The Hotel Worker Behind Doctor Doom's Accent" 24,498 views in two days on 2,830 subscribers. The same story elsewhere: 1,522.
- The search quota of our key resets at 1:30 PM IST. Popular charts and video numbers still work without it.

### First day of the new year (measured 1 January 2027, 10:30 AM IST)

Same method: newest first, 18 to 48 hours old, channels under 10,000 subscribers, 20 to 90 seconds. Median views, share over 10,000.

- KING, all titles together (77 videos): 1,232, 12 %. About the collection only: 865, 9 % with a plain number (22), 763, 11 % with a question or comparison (17): no clear difference.
  46-60 s: 20 % over 10,000; 61-90 s: 7 %. Small groups, but no reason to go over 60 s.
- Clint Eastwood 1,228, 17 % (only 12 videos), as strong as the day before. Spider-Man 1,168, 4 %.
- Falling or weak: new Snape 236, 8 % (was 1,329, 17 %). Love and War 295, 0 %. Golmaal 5 280, 6 %. Doomsday box office 120, 4 %. "Doomsday beats Titanic" 33, 0 %.
- Same hours as our own (11 to 18 hours old): KING cut scenes 724, ours 167 after 14 hours (72 s long; other KING Shorts of 61-90 s: 140, of 20-45 s: 1,077).
  12 grapes 24, ours 5. The sample from last year's New Year's Eve (about 1,070) promised far too much: a holiday topic that everybody posts in the same hour is not for us.
- Our long videos outside Bollywood and animals: 2 to 10 views each in the last five days. Short first; a long only after its Short passes 1,500 views in two days.

### Second day of the new year (measured 2 January 2027, 11 AM IST)

Same method: newest first, 18 to 48 hours old, channels under 10,000 subscribers, 20 to 90 seconds. Median views, share over 10,000.

- Doctor Doom 4,977, 24 % (29 videos); his accent or voice 2,486, 17 % (6). Clint Eastwood 1,188, 20 % (20), steady for three days. KING hit or flop 636, 6 % (16). Voyager 1 631, 0 % (44).
  AI films 321 (the big ones are comedy). Date line and Samoa 153, 0 % (41). Mom and dad 75, 0 % (17). Elephant calf rescue 6, 5 % (21): one hit, the rest nothing.
- **Hour, worldwide topic (Doomsday Shorts, 26-31 December, 337 videos):** 8-9 PM IST median about 1,060, 10-11 PM about 1,220: no clear difference (p = 0.36).
  Space facts: 101 to 153 at five different hours, no difference either. So: the strongest topic goes first, the hour is second.
- Where our views come from: KING and Salman 84 to 100 % India, Doom 70 % India and 19 % US, monkey and dogs 52 % US.
- A Premiere the owner sets up in Studio can't be moved by our tool, and its Short has to come after it, not in the same minute.

### Breakout topics and video length (measured 2 January 2027, evening)

- **One true plane story is the strongest single topic we have measured.** "Pardo's Push" on small channels: median 7,572 views, 21 of 47 videos over 10,000.
  Plane stories in general: median 410, 5 %. Maps and borders: 1,271, 6 % (the second choice). So the single story decides, not the field: measure each one before making it.
- The winners with this story (3.67 million at 86 s, 2.46 million at 37 s, 1.69 million for a 365 s long): the push itself in the very first picture, drawn in 3D, a title a child understands.
  Their viewers write about the window, the trouble over the lost jet, the medal after 22 years. Videos with a wrong hook or AI pictures get mocked: correct details are our chance.
- **Length of long videos** (small channels, same field): 3-6 minutes 0 of 12 over 10,000; 6-10 minutes 7 %; over 20 minutes 17 %. So a long is over 6 minutes or it isn't made. Shorts stay 55-60 s.
- **Hour, fighter jet Shorts** (238 videos, 3 to 8 days old, channels under 10,000): five windows from 4:30 PM to 7:30 AM IST, medians 1,003 to 1,256: no clear difference. 8:30 PM IST stays.
- Series "True plane stories": one Short a day at 8:30 PM IST, one long a week. Under about 1,500 views in two days for the first six Shorts: change to maps.
