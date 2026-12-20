# Publishing setup (one time)

`video-maker publish` uploads a finished, approved run to Google Drive (backup), YouTube (long video + Short) and Instagram (Reel). Everything here is free. You do these steps once. The agents never do them and never upload.

Your settings and secrets live **only** in `~/.video-maker/`. They are never put in the repo, the run folder, the logs or the Drive copy.

```
~/.video-maker/
  publish.config.json        settings (no secrets)
  secrets/                   chmod 700
    youtube-client.json      Google OAuth "Desktop app" client      chmod 600
    youtube-token.json       refresh token (written by publish-auth) chmod 600
    instagram-token.json     long-lived token (written by publish-auth) chmod 600
    instagram-app.json       optional: {"app_id": "...", "app_secret": "..."} chmod 600
```

A secrets file that other users can read is refused (`chmod 600 <file>` fixes it).

## 1. Settings file

Create `~/.video-maker/publish.config.json`:

```json
{
  "approvedBy": "your name",
  "youtube": { "channelId": "UCxxxxxxxxxxxxxxxxxxxxxx", "maxUploadsPerDay": 6, "processingWaitMin": 30 },
  "instagram": { "userId": "17841400000000000", "graphVersion": "v23.0" },
  "drive": { "remote": "gdrive", "folder": "AiVideos" }
}
```

- `youtube.channelId`: YouTube Studio → Settings → Channel → Advanced settings → Channel ID. Publishing stops if you are signed in to any other channel.
- `instagram.userId`: you get it in step 4.
- `drive.folder`: each run goes to `gdrive:AiVideos/<date>-<slug>`.

## 2. Google Drive (rclone)

1. Install rclone: `sudo apt install rclone`, or the newer build from rclone.org (`curl https://rclone.org/install.sh | sudo bash`).
2. Run `rclone config`, then: `n` (new remote), name `gdrive`, storage `drive`, leave client id and secret empty, scope `1` (full access) or `3` (only files rclone creates), then accept the defaults. On WSL answer **n** to "auto config", run the command it prints on Windows (where rclone is also installed), and paste the result back.
3. Check: `rclone lsd gdrive:` lists your Drive folders.

The copy leaves out frames, chunks, temp files, `publish/.sessions.json` and anything that looks like a secret (`**/secrets/**`, `*token*.json`, `client_secret*`, `.env`, `*.pem`, `*.key`). Then `rclone check --one-way` must report 0 differences. Sharing is not changed: the folder stays private.

## 3. YouTube (Google Cloud OAuth, free)

1. Go to https://console.cloud.google.com/ and create a project (for example "daily-brief-publisher"). No billing account is needed.
2. APIs & Services → Library → **YouTube Data API v3** → Enable.
3. APIs & Services → OAuth consent screen: user type **External**; fill in the app name and your email; add the scopes `.../auth/youtube.upload` and `.../auth/youtube.force-ssl`; add your own Google account as a test user.
4. **Publish the app** (Publishing status → In production). While it is still "Testing", Google expires the refresh token after 7 days and you would have to sign in again every week. An unverified app in production still works for your own account; Google shows an "unverified app" warning that you click through once.
5. Credentials → Create credentials → OAuth client ID → Application type **Desktop app** → Download JSON. Save it as `~/.video-maker/secrets/youtube-client.json`, then run `chmod 600 ~/.video-maker/secrets/youtube-client.json`.
6. Sign in once:

   ```bash
   node bin/video-maker publish-auth youtube
   ```

   It prints a Google link and waits on 127.0.0.1. Open the link, pick the channel's Google account and allow access. The refresh token is saved to `secrets/youtube-token.json` (chmod 600). It is never printed.

Limits: a project can upload about **100 videos a day** (videos.insert has its own upload quota; check APIs & Services → Quotas). `maxUploadsPerDay` in the settings is a lower limit you choose, and pre-flight stops before going over it. Google may lock videos from an **unaudited** API project to private. If the first test upload stays private whatever you choose, apply for the YouTube API audit (free form in the Cloud console), or publish those videos by hand in Studio.

## 4. Instagram (professional account + Meta app, free)

1. Make the Instagram account a **professional** account (Creator or Business): Instagram app → Settings → Account type and tools.
2. Link it to a **Facebook Page** you manage: Instagram → Settings → Accounts Center, or the Page's settings → Linked accounts.
3. Go to https://developers.facebook.com/, create an app (type **Business**), and add the product **Instagram** (API setup with Facebook Login).
4. In **Graph API Explorer**, pick your app, then User Token, with the permissions `instagram_basic`, `instagram_content_publish`, `pages_show_list`, `pages_read_engagement` and `business_management`. Generate the token and approve.
5. In the Explorer, run `me/accounts?fields=instagram_business_account{id,username}`. Copy the `instagram_business_account.id` into `instagram.userId` in the settings.
6. Optional, so you get a 60-day token: save `{"app_id": "...", "app_secret": "..."}` (App settings → Basic) as `secrets/instagram-app.json` and run `chmod 600` on it.
7. Save the token:

   ```bash
   node bin/video-maker publish-auth instagram
   ```

   Paste the token when asked. It is read from the keyboard, not from the command line, so it stays out of your shell history. If `instagram-app.json` exists, it is swapped for a long-lived token, and the expiry date is saved. Pre-flight warns 7 days before the expiry; run the same command again with a fresh token.

Limits: 100 API-published posts per 24 hours (pre-flight reads `content_publishing_limit`). Reels: MP4 with the moov atom first, H.264, 23–60 fps, 3 s–15 min, up to 300 MB, AAC audio at 48 kHz or less. The review page checks all of these. No app review is needed while you only post to your own account with your own app (development mode).

## 5. First test (private, 10 seconds)

1. Make a test clip (light, a few seconds of CPU):

   ```bash
   mkdir -p ~/Videos/publish-test-$(date +%F)/en ~/Videos/publish-test-$(date +%F)/upload
   ffmpeg -f lavfi -i color=c=navy:s=1280x720:r=30:d=10 -f lavfi -i sine=f=440:d=10 -c:v libx264 -preset ultrafast -pix_fmt yuv420p -c:a aac -shortest -movflags +faststart ~/Videos/publish-test-$(date +%F)/en/video.mp4
   ```

2. Write `upload/en-long.json` with at least `{"kit":"en-long","language":"en","video":"en/video.mp4","title":"Test","description":"Test upload","tags":["test"]}`.
3. Run `node bin/video-maker review-publish <test run>`. On the page, set Visibility to **Private**, turn off Instagram and Drive, tick the items, type the run name and Approve.
4. Run `node bin/video-maker publish <test run> --dry-run`. Every row should be PASS (this checks your sign-ins).
5. Run `node bin/video-maker publish <test run> --only youtube`, then check Studio and delete the test video by hand.

## Every run after that

```bash
node bin/video-maker review-publish ~/Videos/<run>      # edit, tick, approve on http://127.0.0.1:8765
node bin/video-maker publish ~/Videos/<run> --dry-run
node bin/video-maker publish ~/Videos/<run>
node bin/video-maker publish-status ~/Videos/<run>
```

- A render holds the lock, so `publish` refuses to start until the render is done.
- Ctrl-C stops at a safe point. `publish <run> --resume` continues the same upload session, so a video is never uploaded twice.
- A destination marked `done` in `publish/receipt.json` is never uploaded again.
- Things the APIs cannot do, or that stay manual on purpose (pinning the comment, end screens, the Short's related video, Instagram music), are listed in `video-engine/config/publish-manual.json` and shown in `publish/REVIEW.md`.
