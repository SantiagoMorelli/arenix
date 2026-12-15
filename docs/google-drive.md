# Google Drive: tournament folders and match clips

Arenix writes into **one** Google Drive (the platform admin's), with the
`drive.file` scope: it can only see and change the folders and files it
creates itself, never anything else in that Drive.

## What it does

- **Folders by themselves.** When a tournament is created in a league that has
  Drive turned on, the app answers as usual and, in the background, calls
  `POST /api/drive/folders`. That creates
  `My Drive/<league name>/<tournament name>/{clips, entrevistas, drone}` and
  saves every folder id in `tournament_drive`. If Google fails, the tournament
  is not affected; the admin can retry with **Create Drive folders** in the
  tournament `···` menu (it also repairs trashed folders and follows renames).
- **Clips per match.** Admins and scorers see **Clips** on a match (start-match
  sheet, or the video icon on a played match). Files go from the phone straight
  to the tournament's `clips` folder through a Google resumable upload, so big
  videos never pass through Vercel. Each clip is a row in `match_clips`.
  Drive file name: `Team A vs Team B - <6 chars> - <original name>`; the file's
  modified time is set to the phone file's time.
- **Post-match interviews.** The same sheet has **Add interview**. Those files
  go to the tournament's `entrevistas` folder, are named
  `Entrevista - Team A vs Team B - <6 chars> - <original name>` and are saved in
  `match_clips` with `kind = 'interview'` (clips have `kind = 'clip'`).
  Interviews that are not about one match (start or end of the day) are added
  straight to the `entrevistas` folder in Drive; they are not listed per match.
  The `drone` folder is filled by hand too.
- **Story export.** `/api/story-export` and **Download Story Export** now add
  `tournament.drive` (folder ids and `folderPath`), `matches[].clips` and
  `matches[].interviews` (Drive file ids, names, recordedAt).

## Pieces

| Piece | Where |
|---|---|
| Tables `drive_connection`, `drive_leagues`, `tournament_drive`, `match_clips` | `supabase/migrations/20261215000000_add_drive_integration.sql` |
| `match_clips.kind` (`clip` / `interview`) | `supabase/migrations/20261215010000_add_match_clip_kind.sql` |
| Connect Google (super admin) | Settings → Admin: Google Drive → `POST /api/drive/connect` → Google → `GET /api/drive/callback` |
| Turn a league on (super admin) | League → Settings → Google Drive → `POST /api/drive/settings` |
| Folders | `POST /api/drive/folders`, logic in `api/_lib/driveFolders.js` |
| Clip upload | `POST /api/drive/clips` (`start` / `finish` / `fail`) + `src/services/driveService.js` |
| Download token for the Mac | `GET /api/drive/download-token` (bearer `EXPORT_API_TOKEN`) |

All writes use the service key on the server. Clients can only read
`drive_leagues`, `tournament_drive` and `match_clips` rows of leagues they
belong to. The refresh token is stored encrypted (AES-256-GCM, `DRIVE_TOKEN_KEY`).
Deleting a tournament never deletes anything in Drive.

## One-time setup

1. **Google Cloud** (console.cloud.google.com, signed in with the Drive owner):
   1. Create a project (e.g. "Arenix").
   2. APIs & Services → Library → enable **Google Drive API**.
   3. Google Auth Platform → Branding / Audience: app name Arenix, user type
      **External**, your email as support and developer contact.
   4. Data access → add scopes `.../auth/drive.file`, `openid`, `email`
      (all non-sensitive, so no Google review is needed).
   5. Audience → **Publish app** (status "In production"). In "Testing" the
      refresh token dies after 7 days.
   6. Clients → Create client → **Web application**. Authorized redirect URI:
      `https://arenix-two.vercel.app/api/drive/callback`. Copy the client ID
      and secret.
2. **Vercel** → Project → Settings → Environment Variables (Production):
   - `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` (from step 1.6)
   - `DRIVE_TOKEN_KEY`: output of `openssl rand -base64 32`
   - `APP_URL`: `https://arenix-two.vercel.app`
   - (`SUPABASE_SERVICE_ROLE_KEY` and `SUPABASE_URL` already exist for the export.)
   Redeploy after adding them.
3. **Supabase** → SQL Editor: run
   `supabase/migrations/20261215000000_add_drive_integration.sql`.
4. **In the app**: Settings → Admin: Google Drive → **Connect** → allow Drive.
   Then Bondi Beach League → Settings → Google Drive → turn on.
5. **Check**: create a test tournament; within a few seconds
   `My Drive/Bondi Beach League/<name>/{clips, entrevistas, drone}` appears.

Google's consent screen will say the app "isn't verified" until verification;
for your own account choose Advanced → Go to Arenix. `drive.file` does not
need verification to stay connected.

## Video pipeline (tournament-video)

Read the folder from the export instead of matching names:

```
localRoot  = <Google Drive desktop "My Drive" folder>   # e.g. ~/Library/CloudStorage/GoogleDrive-<email>/My Drive
tournament = export.tournament.drive                    # null for tournaments made before this feature
clipsDir   = localRoot / tournament.folderPath / "clips"
talksDir   = localRoot / tournament.folderPath / "entrevistas"
for match in export.matches:
    for clip in match.clips:                            # already in recording order
        file = clipsDir / clip.fileName                 # or download by clip.driveFileId
    for talk in match.interviews:                       # post-match interviews of that match
        file = talksDir / talk.fileName
# Anything else in talksDir is a tournament-level interview (start or end of the day).
```

A clip that Google Drive desktop has not synced yet can be downloaded straight
from Google, with no Google sign-in on the Mac:

```
GET  <APP_URL>/api/drive/download-token        Authorization: Bearer $ARENIX_EXPORT_TOKEN
  → { accessToken, expiresIn: 3300, scope: "drive.file" }
GET  https://www.googleapis.com/drive/v3/files/<clip.driveFileId>?alt=media
     Authorization: Bearer <accessToken>
```

The token uses Arenix's own Google connection with the `drive.file` scope, so
it only opens files Arenix created (never the rest of the Drive). It lasts
about an hour; ask for a new one when it runs out.

When `export.tournament.drive` is null (e.g. Good Vibes 3, whose folder was
made by hand), keep the old lookup by tournament name.
