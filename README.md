# TagTunes

TagTunes is a local-first web app for building Spotify playlists from your own tags.

Import your library metadata, tag songs manually, describe a mood in plain English, and let TagTunes rank tracks from your own local database before exporting the final playlist back to Spotify.

## Screenshots

### Dashboard

![TagTunes dashboard](docs/screenshots/dashboard.png)

### Library

![TagTunes library](docs/screenshots/library.png)

### Generate

![TagTunes generate flow](docs/screenshots/generate.png)

## What it does

- Connects to Spotify with Authorization Code + PKCE
- Imports saved tracks and selected playlists
- Stores tags, notes, and memory locally
- Parses natural-language prompts into structured filters
- Ranks tracks locally from your own library
- Creates a private Spotify playlist from the selected results

Example prompt:

`Melancholy Hindi songs by Arijit Singh from the 2010s`

## Quick start

### 1. Create a Spotify app

Create an app in the [Spotify Developer Dashboard](https://developer.spotify.com/dashboard).

Use:

- App type: `Web app`
- Redirect URI: `http://127.0.0.1:3000/api/spotify/callback`
- Scopes: `user-library-read playlist-read-private playlist-modify-private user-read-private`

Note:

- TagTunes uses PKCE, so you do **not** need `SPOTIFY_CLIENT_SECRET`

### 2. Create your `.env`

Copy `.env.example` to `.env` and fill in your values:

```env
SPOTIFY_CLIENT_ID=
SPOTIFY_REDIRECT_URI=http://127.0.0.1:3000/api/spotify/callback
SPOTIFY_SCOPES=user-library-read playlist-read-private playlist-modify-private user-read-private
APP_URL=http://127.0.0.1:3000
DATABASE_URL=file:./dev.db

LLM_BASE_URL=
LLM_API_KEY=
LLM_MODEL=

OPENROUTER_API_KEY=
OPENROUTER_MODEL=
OPENROUTER_APP_NAME=TagTunes
```

Notes:

- `.env` is gitignored
- keep `APP_URL` and `SPOTIFY_REDIRECT_URI` on the same host
- use `127.0.0.1`, not your LAN IP
- AI config is optional; if you leave it blank, TagTunes uses the fallback parser

### 3. Install and run

```bash
npm install
npm run db:init
npm run dev
```

Open:

[http://127.0.0.1:3000](http://127.0.0.1:3000)

## How to use

1. Click `Connect Spotify`
2. Open `Dashboard`
3. Run `Sync Saved Tracks`
4. Click `Load Playlists` and import the playlists you want
5. Open `Library` and add tags or notes
6. Open `Generate`
7. Parse a prompt and preview the ranked matches
8. Create a Spotify playlist

## Project structure

- `src/app` pages and API routes
- `src/components` UI
- `src/lib` auth, Spotify, AI, ranking, queries
- `prisma/schema.prisma` data model
- `prisma/migrations` database migrations

## Notes

- This repo is built for a single local user workflow
- Spotify is used for auth, metadata import, and playlist export only
- TagTunes stores tokens in local SQLite for this MVP, so it is best treated as a local personal app unless you harden it for production
