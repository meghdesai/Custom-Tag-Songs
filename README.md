# TagTunes

TagTunes is a local-first web app for building Spotify playlists from your own tags.

Instead of relying on Spotify recommendations, you import your library metadata, tag songs manually, describe a mood in plain English, and let TagTunes filter and rank tracks from your own local database.

## What it does

- Connects to Spotify with Authorization Code + PKCE
- Imports saved tracks and selected playlists
- Stores tags, notes, memory, and ranking data locally
- Parses natural-language prompts into structured filters
- Ranks tracks locally from your own library
- Creates a private Spotify playlist from the selected results

Example prompt:

`Melancholy Hindi songs by Arijit Singh from the 2010s`

## Stack

- Next.js App Router
- TypeScript
- Tailwind CSS
- Prisma
- SQLite
- Zod
- Spotify Web API
- OpenAI-compatible LLM API or OpenRouter

## Quick start

### 1. Create a Spotify app

Create an app in the [Spotify Developer Dashboard](https://developer.spotify.com/dashboard).

Use:

- App type: `Web app`
- Redirect URI: `http://127.0.0.1:3000/api/spotify/callback`

Required scopes:

```env
user-library-read playlist-read-private playlist-modify-private user-read-private
```

Note:

- This app uses PKCE, so you do **not** need `SPOTIFY_CLIENT_SECRET`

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

Important:

- `.env` is ignored by git
- keep `APP_URL` and `SPOTIFY_REDIRECT_URI` on the same host
- use `127.0.0.1`, not your school or LAN IP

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
2. Go to `Dashboard`
3. Run `Sync Saved Tracks`
4. Click `Load Playlists` and import the playlists you want
5. Open `Library` and add tags or notes
6. Open `Generate`
7. Parse a prompt
8. Preview the ranked results
9. Create a Spotify playlist

## AI setup

TagTunes works with:

- OpenRouter
- any OpenAI-compatible chat-completions endpoint
- no AI provider at all, using the deterministic fallback parser

### Simplest OpenRouter setup

```env
OPENROUTER_API_KEY=your_key_here
OPENROUTER_MODEL=openai/gpt-4o-mini
OPENROUTER_APP_NAME=TagTunes
```

### Generic OpenAI-compatible setup

```env
LLM_BASE_URL=
LLM_API_KEY=
LLM_MODEL=
```

### If OpenRouter fails

Common causes:

- privacy settings block the selected free model
- provider restrictions are too narrow
- free models return `429` because of rate limiting

If AI parsing fails, TagTunes falls back to the local parser so the app still works.

## What stays local

Spotify is only used for:

- login
- library and playlist metadata import
- playlist export

TagTunes is the source of truth for:

- tags
- notes
- memory across sessions
- prompt parsing results
- ranking logic

TagTunes does **not**:

- download audio files
- use Spotify audio analysis
- use Spotify audio features or recommendation endpoints

## Project structure

- `src/app` pages and API routes
- `src/components` UI
- `src/lib` auth, Spotify, AI, ranking, queries
- `prisma/schema.prisma` data model
- `prisma/migrations` database migrations

## Useful scripts

```bash
npm run dev
npm run build
npm run lint
npm run db:init
npm run db:reset
npm run db:studio
```

## Current limitations

- built for a single local user
- local SQLite storage for development
- track language is manual
- no background sync
- no automated tests yet

## Security note

This repo is meant for local personal use first.

It stores Spotify tokens in the local SQLite database for the current user session. That is fine for a local MVP, but not enough for a production multi-user deployment without stronger secret management and token protection.
