# Publishing: one file, one command

```bash
bin/youtube ~/Videos/king/ --check    # shows what would go out and every problem; uploads nothing
bin/youtube ~/Videos/king/            # publishes on YouTube what that folder's description.txt says
bin/drive ~/Videos/king/              # copies any folder, with its subfolders, to Google Drive: AiVideos/king/
```

1. Review and change `description.txt` in the film's folder. It holds everything: which video, title, description, tags, thumbnail, comment, settings, time.
2. Run `bin/youtube PATH`. Running it is your approval. One problem anywhere and nothing is uploaded.

**When:** no `PUBLISH AT` line, or `PUBLISH AT: NOW` = public right away. `PUBLISH AT: 30 Dec 2026, 4:30 AM IST` = YouTube makes it public at that time.
Run the same command again whenever you like: it continues after a break, never uploads a video twice, and posts the comments of scheduled
videos once they are public. `--only long,short-1` takes only those videos. From a timer or script add `--yes`.

First time on a PC: `git pull`, then steps 1, 2 and 5 below.

## description.txt

Copy [description-template.txt](description-template.txt). One block per video:

```text
============================================================
YOUTUBE SHORT 1   file: short-1.mp4   cover: thumbnails/short-1.jpg
============================================================

PUBLISH AT: 30 Dec 2026, 4:30 AM IST

TITLE
The title

DESCRIPTION
----
The text, word for word as it will stand on YouTube.
Watch the full video: [link to the full video]
----

TAGS
first tag, second tag

PINNED COMMENT
A question for the viewers

SETTINGS
Category: Entertainment
```

| Part | |
| --- | --- |
| Heading | `YOUTUBE LONG`, `YOUTUBE SHORT 1`, `YOUTUBE SHORT 2` …; `file:` and `thumbnail:` (or `cover:`) are files inside the folder |
| `PUBLISH AT` | optional; day, month, year, time. IST, ET, PT, UTC or `+05:30`; no zone = IST. Unclear, past or less than 15 minutes away is refused, never guessed |
| `TITLE` | needed; the first line counts, `OTHER TITLES` are ideas for you |
| `DESCRIPTION` | between two `----` lines it goes out word for word (only `<` and `>` become `‹` and `›`, YouTube refuses them). Without the `----` lines, like/share/subscribe lines, `CHAPTERS`, `CREDITS` and hashtags are put together for you |
| `[link to the full video]` | becomes the real link, in a Short's description and comment. The full video always goes up first |
| `TAGS`, `PINNED COMMENT` | optional. The comment is posted when the video is public; pinning is one click for you |
| `SETTINGS` | optional: `Category:`, `Visibility:` Public/Unlisted/Private, `Made for kids:` Yes/No, `Altered or synthetic content:` Yes/No, `Playlist:` its link, `Language:` English/Hindi. Without them: Entertainment, public, not for kids, no. Other words are notes for you |

Blocks for Instagram, Facebook, Threads and "When to post" may stand in the same file: `bin/youtube` skips them. A video without a block is left out.
An `.srt` with the same name as the video becomes its subtitles. What is uploaded is noted in `publish/receipt.json` in the folder: don't delete it, and
publish a film from one PC only. Changing `description.txt` after a video is up does not change the video.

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
Until it is granted, upload the YouTube videos by hand in YouTube Studio (paste from `description.txt`), then note the link with
`bin/publish byhand NAME youtube:long LINK`, so that the Shorts link to it. Drive and Instagram are not affected. After the audit run the test again.

### Optional: your own words

`~/.video-maker/publish.config.json`, next to what the sign-ins wrote there:

```json
{
  "channel": { "name": "The Daily Brief", "instagramHandle": "@yourhandle", "cta": "…", "ctaHinglish": "…", "ctaInstagram": "…" },
  "drive": { "folder": "AiVideos" }
}
```

`"defaults": {"categoryId": "24", "privacy": "public", "playlistId": "…"}` in the same file is used where a `description.txt` says nothing.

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
- Instagram and everything at once: `bin/publish run NAME` shows what goes out and asks you to type the name.
- Limits: 100 YouTube uploads a day per project, 100 Instagram posts a day.

## The folder

One folder per film, made by `bin/studio deliver RUN NAME` in `~/Videos/_deliver/NAME/`:

```text
long.mp4   short-1.mp4   short-2.mp4 …
image-rights.txt
description.txt
thumbnails/long.jpg   thumbnails/short-1.jpg …
```

If you change `description.txt` in there, your words are kept when the folder is made again. Instagram has no schedule in its API: a Reel block
with a later time is left out of `bin/publish run` until then, or schedule it in the app.

**`bin/drive PATH`** takes any folder. It shows the list, asks y/n, and sends only what is new or changed. Hidden files, links, keys and the tool's
own `publish/` notes stay here; nothing on Drive is deleted. `--list` only shows, `--yes` doesn't ask.

## Growing the channel

- `bin/publish research "topic" --region IN` finds videos that beat **their own channel's** usual views, so you see what works and not only who is big.
- `bin/publish stats` shows the second where viewers leave each of your videos, and feeds `lessons.md`.

- `bin/publish tags "topic"` lists the hashtags, tags and searches of well-watched videos on a topic.
- `bin/publish timesheet` shows what went out when, what is planned, and the next free times.

How we use them: [growth-playbook.md](growth-playbook.md). All of them write to `~/Videos/_learning/`. They show what appears together, not what causes views.

`bin/publish help` lists everything.
