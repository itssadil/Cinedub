# CineDub

A Netflix/Letterboxd-inspired movie streaming web app built with **Next.js 16 (App Router)**, **TypeScript**, **Tailwind CSS v4**, **hls.js** and **Lucide** icons. Its headline feature is a custom video player with **dubbed audio switching** and a **multi-language subtitle engine**.

## Quick start

```bash
npm install
npm run dev          # http://localhost:3000
```

The app works immediately with a built-in demo catalogue. To load real movies from TMDB:

1. Create a free account at <https://www.themoviedb.org/signup>.
2. Go to **Settings → API** (<https://www.themoviedb.org/settings/api>) and request a free developer key.
3. Copy the env template and paste in your key. Either the v3 **API Key** or the v4 **API Read Access Token** works:
   ```bash
   cp .env.example .env.local
   # edit .env.local
   NEXT_PUBLIC_TMDB_API_KEY=your_real_key
   ```
4. Restart `npm run dev`. For production, run `npm run build && npm start` again after changing the key.

If the key is missing or TMDB can't be reached, every page falls back to the mock data automatically.

## Features

| Page | What it does |
| --- | --- |
| `/` | Spotlight hero ("Watch Now" / "More Info"), Continue Watching, and rows for Trending, **Popular Dubbed Movies** (with `EN \| HI \| ES \| BN` badges), Top Rated, Popular, Action, Sci-Fi and Drama |
| `/movie/[id]` | Custom player with a Server 1 (HLS stream) / Server 2 (YouTube trailer) selector, metadata, audio and subtitle availability, cast, and "You May Also Like" |
| `/browse` | Filter by genre, release year, dubbed language and subtitle language. On mobile the filters open in a bottom drawer. |
| `/search` | Live search with debouncing, plus genre and original-language filters |
| `/watchlist` | My List and Continue Watching with progress bars, stored in `localStorage` |

### Video player (`components/VideoPlayer.tsx`)

- **Dubbed audio switcher.** For each language it tries, in order:
  1. an **hls.js** alternate audio rendition (`hls.audioTrack`)
  2. native **`HTMLMediaElement.audioTracks`** (Safari / iOS native HLS)
  3. a **synchronized secondary `<audio>` element**: the video is muted and the dub track follows play, pause, seek and playback rate, with drift correction (±250 ms)

  The menu shows which method is active ("Playing via: HLS audio track / Synced dub track") and marks languages that are embedded in the stream as **IN STREAM**.
- **Subtitles / CC.** Native `<track>` WebVTT elements set to `hidden` mode, drawn in a custom overlay. Languages: Off, English, Spanish, Hindi, Bengali and Arabic (Arabic renders right-to-left). You can set the font size (S/M/L), background opacity and text color.
- **Controls.** Play/pause, ±10 s skip, a scrubbable progress bar with a buffer indicator and hover time, speed (0.5×–2×), volume/mute, Picture-in-Picture and fullscreen (landscape lock on phones, `webkitEnterFullscreen` on iOS).
- **Mobile.** Double-tap the left or right side to seek, tap to show or hide the controls, and the settings open as a bottom sheet.
- **Keyboard.** `Space`/`K` play, `←`/`→` seek, `↑`/`↓` volume, `M` mute, `F` fullscreen, `C` captions.
- **Resilience.** If an HLS stream fails, playback switches automatically to an MP4 backup. Progress, volume, language and subtitle preferences are saved.

## Demo media and honest caveats

- **Streams** (`lib/streams.ts`) are public test assets: Blender Foundation open movies (*Tears of Steel*, *Sintel*, *Big Buck Bunny*) and Shaka Player's multi-language *Angel One* HLS. The same streams play for every title. Replace `streamFor()` with your own catalogue mapping.
- **Dub audio files** in `public/audio/dub-*.mp3` are short **synthesized placeholder beds** (one distinct motif per language), so you can clearly hear the synced-track switch. No public-domain film has real Hindi, Bengali or Japanese dubs. In production, point `DUB_AUDIO_URLS` at real dubbed audio files that match the video's length, or package the dubs as HLS alternate audio renditions.
- **Subtitles** in `public/subtitles/*.vtt` are generic sample lines that cycle over 20 minutes, so they appear on any stream.
- **Dub and subtitle availability** for TMDB titles is generated deterministically from the movie id, because TMDB does not provide dubbing metadata.
- Regenerate the sample assets with `python3 scripts/generate-assets.py` (ffmpeg is needed for the audio).

## Project structure

```
app/            routes (/, /movie/[id], /browse, /search, /watchlist, /api/search)
components/     VideoPlayer, WatchSection, HeroBanner, MovieRow, MovieCard, filters, nav…
lib/            tmdb.ts (API + fallback), mock-data.ts, streams.ts, storage.ts, languages.ts, genres.ts
types/          movie.ts, player.ts
public/         subtitles/*.vtt, audio/dub-*.mp3
```

## Scripts

- `npm run dev`: development server
- `npm run build`: production build (includes type checking)
- `npm start`: serve the production build
- `npm run typecheck`: run `tsc --noEmit`

This product uses the TMDB API but is not endorsed or certified by TMDB.
