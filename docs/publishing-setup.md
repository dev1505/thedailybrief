# Publishing: setup once, then one click per video

```bash
bin/publish            # opens the page: review, choose platforms, "Approve and upload"
bin/publish ~/Videos/king/    # the same for one folder, wherever it is
bin/drive ~/Videos/king/      # copy any folder, with its subfolders, to Google Drive: AiVideos/king/
```

Nothing is uploaded before you press **Approve and upload** and confirm the list. That approval belongs to exactly the
files and texts on the page; if one byte changes, it no longer counts and you approve again.

Sign-ins are kept only in `~/.video-maker/` (secrets in `secrets/`, readable by you alone), never in this repo, the video folders or Drive.

## Setup

Do steps 1-3 for Google (one app serves YouTube and Drive), step 4 for Instagram. You can stop after any step: a platform
that is not signed in is simply left out.

### 1. Google Cloud project (free, no card)

1. https://console.cloud.google.com/ → new project, e.g. `daily-brief-publisher`.
2. APIs & Services → Library → enable **YouTube Data API v3**, **YouTube Analytics API** and **Google Drive API**.
3. **Google Auth Platform** (the old "OAuth consent screen", https://console.cloud.google.com/auth/overview) → Get started: app name, your email,
   audience **External**, contact email.
4. Left menu **Audience** (https://console.cloud.google.com/auth/audience) → Publishing status → **Publish app** → In production.
   While it says "Testing", Google ends your sign-in every 7 days. You don't need Google's app verification for your own account:
   you click through one "unverified app" warning.
   Is the button grey ("complete the configuration on the Branding page")? Fill in and save app name, support email and developer contact on
   **Branding**. Still grey: on Audience → Test users add the Google accounts you sign in with. Everything works then, but
   `bin/publish login youtube` and `login drive` have to be repeated every 7 days.
5. Clients (https://console.cloud.google.com/auth/clients) → Create client → **Desktop app** → Download JSON. Then:

   ```bash
   mkdir -p ~/.video-maker/secrets && chmod 700 ~/.video-maker/secrets
   mv /mnt/c/Users/<you>/Downloads/client_secret_*.json ~/.video-maker/secrets/youtube-client.json
   chmod 600 ~/.video-maker/secrets/youtube-client.json
   ```

### 2. Sign in to YouTube

```bash
bin/publish login youtube
```

Open the link, choose the channel, tick **every** box. The channel is remembered: uploads to any other channel are refused.
Custom thumbnails need a phone-verified channel (https://www.youtube.com/verify).

### 3. Sign in to Google Drive

```bash
bin/publish login drive
```

It may be another Google account than the channel's. The tool can only see files it made itself.

### 4. Instagram

1. Instagram app → Settings → Account type → **Professional** (Creator or Business). Link it to a **Facebook Page** you manage.
2. https://developers.facebook.com/ → create an app of type **Business** → add **Instagram** (API setup with **Facebook Login**).
3. App settings → Basic: copy the App ID and App secret into a file (needed for a sign-in that does not expire):

   ```bash
   nano ~/.video-maker/secrets/instagram-app.json      # {"app_id": "…", "app_secret": "…"}
   chmod 600 ~/.video-maker/secrets/instagram-app.json
   ```
4. Graph API Explorer → your app → User Token with `instagram_basic`, `instagram_content_publish`, `pages_show_list`,
   `pages_read_engagement`, `business_management` → Generate.
5. Paste that token right away (it lives about an hour):

   ```bash
   bin/publish login instagram
   ```

   The account is found by itself, and the Page token that is kept does not expire.

### 5. Test, and Google's audit

```bash
bin/publish test
```

It uploads a 5-second film, tries to make it unlisted, reads the result back and deletes it; puts a small file on Drive and
removes it; and checks the Instagram sign-in.

**If it says Google keeps uploads private:** Google locks every upload from an API project it has not audited, and such a
video cannot be made public later, not even by hand. Ask for the free audit at
https://support.google.com/youtube/contact/yt_api_form (say: one channel, your own videos, you approve each upload).
Until it is granted, upload the YouTube videos by hand: the page has a Copy button on every text. Then paste the link into
"Already uploaded by hand?", so that the Shorts link to it. Drive and Instagram are not affected. After the audit run the test again.

### Optional: your own words

`~/.video-maker/publish.config.json`, next to what the sign-ins wrote there:

```json
{
  "channel": { "name": "The Daily Brief", "instagramHandle": "@yourhandle", "cta": "…", "ctaHinglish": "…", "ctaInstagram": "…" },
  "drive": { "folder": "AiVideos" }
}
```

"Use these choices for every new video" on the page stores the platforms, visibility, category and playlists you start with.

## What goes where

| | Sent by the tool | Left for you (no API) |
| --- | --- | --- |
| Google Drive | `AiVideos/<folder name>/`: videos, `description.txt`, `image-rights.txt`, `thumbnails/`; checksums compared | |
| YouTube | title, summary, like/share/follow/subscribe, chapters, credits, hashtags, tags, thumbnail, category, visibility or schedule, comment | pin the comment, end screen, A/B test |
| Shorts | the same with a teaser and the link to the full video, own 9:16 thumbnail | pin the comment, set Related video |
| Instagram | the Short as a Reel: title line, caption, up to 5 hashtags, cover | schedule, music |

- The Reel's cover: Instagram only takes a cover from a public address, so the picture's Drive copy is shared by link for the
  minutes Instagram needs and made private again. Without the Drive sign-in, a frame of the video is the cover.
- A Short waits if its full video fails. A video whose title is already on the channel is refused.
- Interrupted? Press the button again: the same upload goes on, nothing goes up twice (`publish/receipt.json` in the folder; don't delete it).
- Limits: 100 YouTube uploads a day per project, 100 Instagram posts a day.

## A folder it understands

One folder per film, made by `bin/studio deliver RUN NAME` in `~/Videos/_deliver/NAME/`:

```text
long.mp4   short-1.mp4   short-2.mp4 …
image-rights.txt
description.txt
thumbnails/long.jpg   thumbnails/short-1.jpg …
```

`en-long.mp4`, `hinglish-short-1.mp4`, `thumbnails/long-A.jpg` work too. If you change `description.txt` in there, your words are kept when the folder is made again.
`description.txt`:

```text
==================================================
LONG VIDEO
==================================================
PUBLISH AT: 30 Dec 2026, 4:30 AM IST        or NOW
TITLE (pick one, best first)
1. …
DESCRIPTION
…                      hashtags on their own line
CHAPTERS
0:00 …
TAGS
a, b, c
PINNED COMMENT
…
==================================================
SHORT 1                own TITLE, DESCRIPTION, TAGS and PINNED COMMENT; [link to the full video] where the link goes
==================================================
==================================================
REEL 1                 optional: DESCRIPTION = the Instagram caption; without it the Short's text is used
==================================================
==================================================
WHEN TO POST, FACEBOOK, THREADS      optional, for you to post by hand: the tool skips them
==================================================
==================================================
CREDITS                becomes image-rights.txt
==================================================
```

Written to be copied by hand as well: `----` lines around a text, an `OTHER TITLES` list, and a `SETTINGS` part are left out of the upload.
A heading may name its file (`YOUTUBE SHORT 1   file: …`), but its first number must be the number of the Short or Reel, and only blocks that are
posted by hand may say Facebook or Threads. A Short with its own `Credits:` (small letters) gets no second credits list. Short 2 sits beside the others as `short-2.mp4`.

**Posting times.** `PUBLISH AT` in a YouTube block becomes YouTube's own schedule: after you approve, the video is uploaded as private with its title,
description, tags, category and thumbnail, and YouTube makes it public at that time, also when this PC is off. IST, ET, PT, UTC or `+05:30`; no zone means IST.
A time without a year, with the wrong weekday, in the past or less than 15 minutes away is refused, never guessed.
- `bin/publish test` must have passed once, because Google keeps videos of a project it has not audited private, schedule or not.
- Instagram has no schedule in its API. A Reel block with a later time is left out until then: run `bin/publish` again at that time, or schedule it in the app.
- Comments can only be posted on public videos: `bin/publish comments NAME` once they are.
- `SETTINGS` is read for `Category: …` and `"Altered or synthetic content": Yes`; the rest is a note for you.

**`bin/drive PATH`** takes any folder. It shows the list, asks y/n, and sends only what is new or changed. Hidden files, links, keys and the tool's
own `publish/` notes stay here; nothing on Drive is deleted. `--list` only shows, `--yes` doesn't ask.

An `.srt` with the same name as a video is uploaded as its captions.

## Growing the channel

- On the page, "Ideas for more reach" checks titles, chapters, hashtags and captions, and says whether a hint is a platform rule, a study or a rule of thumb.
- `bin/publish research "topic" --region IN` finds videos that beat **their own channel's** usual views, so you see what works and not only who is big.
- `bin/publish stats` shows the second where viewers leave each of your videos, and feeds `lessons.md`.

Both write to `~/Videos/_learning/`. They show what appears together, not what causes views.

`bin/publish help` lists everything. Runs with upload kits (`video-maker review-publish` / `publish`) work as before.
