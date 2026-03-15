# TagTunes

TagTunes is a local-first web app for turning your Spotify library into a personal, tag-driven playlist engine.

It connects to Spotify for authentication, metadata import, and playlist export, but your own database remains the source of truth for:

- custom tags
- notes
- persistent AI memory
- ranking logic
- AI prompt parsing results

The MVP is built for a single-user personal workflow and runs locally with Next.js, Prisma, and SQLite.

## Why TagTunes

Spotify is great at storage and playback, but not at preserving your personal context. TagTunes exists for the cases where you want your own curation layer:

- "late-night Hindi songs from the 2010s"
- "melancholy Arijit Singh tracks I tagged nostalgic"
- "winter songs with notes about rain or heartbreak"

Instead of relying on Spotify recommendations, TagTunes lets you import metadata, tag songs manually, parse natural-language prompts into structured filters, rank tracks locally, and export the final playlist back to Spotify.

## What the app does

- Connects to Spotify with Authorization Code + PKCE
- Imports your saved tracks
- Imports your playlists metadata and playlist membership
- Stores tracks, albums, artists, tags, notes, and import sources locally
- Lets you tag songs manually with fast inline and bulk tagging
- Accepts a natural-language prompt like `Melancholy Hindi songs by Arijit Singh from the 2010s`
- Stores reusable AI memory across sessions so prompt parsing can remember your stable taste
- Parses that prompt into structured JSON with an OpenAI-compatible API
- Supports OpenRouter directly through a dedicated API key/model path
- Falls back to a deterministic local parser if LLM env vars are missing or the LLM fails
- Filters and ranks tracks from your local DB
- Creates a private Spotify playlist from the selected ranked tracks

## Stack

- Next.js 16 App Router
- TypeScript
- Tailwind CSS
- Prisma
- SQLite
- Zod
- Spotify Web API
- OpenAI-compatible chat completions via `fetch`
- Custom cookie/session auth for the local app

## Product architecture

- Spotify is used only for:
  - login
  - library and playlist metadata import
  - playlist creation/export
- TagTunes owns:
  - tags
  - notes
- language overrides
- persistent AI memory
- prompt parsing
- ranking
- No audio files are downloaded.
- No Spotify audio features, audio analysis, or recommendation endpoints are used.

## Spotify auth flow

TagTunes uses Authorization Code with PKCE for a web app:

1. `/api/spotify/login` generates a `code_verifier`, `code_challenge`, and state.
2. The verifier and state are stored in secure `httpOnly` cookies.
3. Spotify redirects back to `/api/spotify/callback`.
4. The callback exchanges the code for an access token and refresh token.
5. The Spotify profile and token data are stored server-side in SQLite.
6. A separate local session cookie is created for the app itself.
7. Spotify access tokens are refreshed automatically on the server when expired.

This MVP does not use `SPOTIFY_CLIENT_SECRET`. For a web app using Authorization Code + PKCE, the client ID plus PKCE verifier/challenge pair is sufficient.

## Spotify dashboard setup

Create a Spotify app in the Spotify Developer Dashboard and configure:

- App type: Web app
- Client ID: copy into `SPOTIFY_CLIENT_ID`
- Redirect URI:
  - `http://127.0.0.1:3000/api/spotify/callback`

Required scopes for this MVP:

- `user-library-read`
- `playlist-read-private`
- `playlist-modify-private`
- `user-read-private`

Example:

```env
SPOTIFY_SCOPES=user-library-read playlist-read-private playlist-modify-private user-read-private
```

## Environment variables

Copy `.env.example` into `.env` if needed and fill the values:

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

- `DATABASE_URL=file:./dev.db` resolves to `prisma/dev.db` with the current Prisma setup.
- If `OPENROUTER_API_KEY` is set, TagTunes defaults the AI base URL to OpenRouter automatically.
- If both generic and OpenRouter env vars are blank, the app still works and uses the deterministic fallback parser.
- Do not commit your `.env` file to GitHub.

### OpenRouter quick setup

If you want the simplest AI config path right now, use:

```env
OPENROUTER_API_KEY=your_key_here
OPENROUTER_MODEL=openai/gpt-4o-mini
OPENROUTER_APP_NAME=TagTunes
```

If you use a free OpenRouter model and parsing falls back with a `404`, check your OpenRouter privacy settings:

- OpenRouter can block routing when your account-level privacy policy excludes all providers for that free model
- OpenRouter can also block routing if your account-level allowed provider list is too narrow for that model
- The error typically mentions `No endpoints found matching your data policy`
- Or `No allowed providers are available for the selected model`
- The fix is either:
  - relax the relevant privacy toggle in [OpenRouter Settings > Privacy](https://openrouter.ai/settings/privacy), or
  - remove a restrictive `Allowed Providers` rule in OpenRouter if the model is not actually served by that provider, or
  - switch to a paid model / different router that matches your privacy policy

You can still override everything manually with:

- `LLM_BASE_URL`
- `LLM_API_KEY`
- `LLM_MODEL`

## Local setup

Install dependencies:

```bash
npm install
```

Initialize the SQLite database:

```bash
npm run db:init
```

If you want a fresh database:

```bash
npm run db:reset
```

Start the app:

```bash
npm run dev
```

Open:

- [http://127.0.0.1:3000](http://127.0.0.1:3000)

## Prisma schema and migrations

- Prisma schema lives at `prisma/schema.prisma`
- Initial SQL migration lives at `prisma/migrations/20260309170000_init/migration.sql`

The project also ships with:

- `npm run db:generate`
- `npm run db:init`
- `npm run db:reset`
- `npm run db:studio`

## Main pages

- `/` landing page with product overview and Spotify connect button
- `/dashboard` profile summary, stats, sync controls
- `/library` searchable table, bulk selection, quick-add tags, detail drawer
- `/tags` create, rename, recolor, and delete tags
- `/generate` prompt parsing, JSON preview, ranked results, Spotify playlist export
- `/settings` connection status, env configuration checklist, and persistent AI memory editor

## Import flow

### Saved tracks

- Uses Spotify current user saved tracks endpoint
- Handles pagination
- Upserts albums, artists, tracks, and saved-track membership
- Stores raw Spotify track JSON locally for debugging
- Re-running sync is idempotent

### Playlists

- Loads current user playlists via Spotify
- Lets you select which playlists to import
- Imports track membership for playlists you own or collaborate on
- Saves other followed playlists as metadata-only because Spotify restricts playlist item access for non-owned, non-collaborative playlists
- Uses Spotify's current `/items` playlist endpoints, which replaced the older `/tracks` routes for development-mode apps in February 2026
- Upserts playlist metadata locally
- Rebuilds imported playlist membership on refresh for owned playlists

### Rate-limit handling

Spotify requests retry on HTTP `429` with backoff based on `Retry-After` when available.

## Tagging workflow

The library page supports:

- text search
- artist filter
- year filter
- tag filter
- tagged vs untagged filter
- bulk selection
- bulk add/remove tags
- inline quick-add tag popovers
- per-song detail drawer
- freeform note editing
- optional language field per track

## AI parsing

The parser route is:

- `POST /api/ai/parse-query`

Input:

```json
{
  "prompt": "Melancholy Hindi songs by Arijit Singh from the 2010s"
}
```

Output shape:

```json
{
  "hard_filters": {
    "artist": "Arijit Singh",
    "language": "Hindi",
    "year_start": 2010,
    "year_end": 2019
  },
  "soft_tags": ["Melancholy"],
  "exclude_tags": [],
  "max_results": 25,
  "playlist_name": "Melancholy Hindi Arijit Singh 2010-2019"
}
```

LLM behavior:

- Uses `POST {LLM_BASE_URL}/chat/completions`
- Defaults to OpenRouter automatically when `OPENROUTER_API_KEY` is present
- Sends a strict JSON-only instruction
- Validates the response with Zod
- Injects saved user memory into the LLM prompt when available
- Falls back gracefully if the LLM is unavailable

## Memory across sessions

TagTunes now stores persistent AI memory per user in SQLite.

You can edit it in `/settings` and use it for:

- favorite artists
- default languages
- preferred moods
- rough playlist size preferences
- stable taste or curation constraints

That memory is sent to the configured LLM provider during prompt parsing and survives browser restarts and new local sessions.

The Generate page also shows up to 3 recent unique prompts so you can quickly reuse them across sessions without filling the screen with duplicates.

## Ranking logic

Ranking is entirely local.

Hard filters:

- artist exact/close normalized match
- language exact normalized match
- release year range

Exclusions:

- excluded tags remove tracks immediately

Soft scoring:

- `+10` exact soft-tag match
- `+4` partial/related tag match
- `+2` note text mention
- `-8` note text that hints at an excluded vibe

Each result also returns `reasons` to explain why it matched.

## Playlist export

The export route:

- creates a private Spotify playlist
- adds selected track URIs in ranked order
- stores the resulting Spotify playlist ID and URL locally
- returns a link to open the playlist in Spotify

## Full local test flow

1. Start the app with `npm run dev`.
2. Open [http://127.0.0.1:3000](http://127.0.0.1:3000).
3. Click `Connect Spotify`.
4. Open `/dashboard`.
5. Run `Sync Saved Tracks`.
6. Load playlists and import one or more playlists.
7. Open `/library`.
8. Add a few custom tags and notes to tracks.
9. Open `/generate`.
10. Parse a prompt and preview the ranked results.
11. Create a Spotify playlist and open it from the success link.

## Open-source notes

If you publish this repo publicly:

- keep `.env` out of version control
- use a fresh Spotify app/client ID for your own deployment
- rotate any keys you used locally before sharing screenshots or demos
- remember this MVP stores Spotify tokens in a local SQLite database for a single-user local workflow

This repo is intentionally optimized for local development and personal use first. If you want to host it for multiple users, add stronger secret management, encrypted token storage, a production session strategy, and a proper deployment story.

## Known limitations

- The app is scoped for a single local user session.
- There is no background sync yet.
- Playlist import is manual per selected playlist.
- Track language is manual, not auto-detected.
- The fallback parser is intentionally simple and less expressive than the LLM path.
- There is no test suite yet.

## Future improvements

- saved queries UI
- editable ranking weights
- richer tag hierarchies and aliases
- duplicate detection and merge tools
- playlist refresh history
- multi-user support
- automated sync jobs
- richer prompt explanation and debug traces

## Verification completed

The current project was verified with:

```bash
npm run lint
npm run build
npm run dev
```
