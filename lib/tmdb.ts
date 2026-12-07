import type { BrowseFilters, Movie, MovieDetails, MovieRowData, SearchFilters } from "@/types/movie";
import { GENRE_IDS, GENRES } from "./genres";
import { deriveAvailability } from "./languages";
import { getMockDetails, isMockId, mock, MOCK_MOVIES } from "./mock-data";

const API = "https://api.themoviedb.org/3";
const IMG = "https://image.tmdb.org/t/p";

function apiKey(): string | null {
  const key = (process.env.TMDB_API_KEY ?? process.env.NEXT_PUBLIC_TMDB_API_KEY ?? "").trim();
  if (!key || key === "your_api_key_here") return null;
  return key;
}

export function isTmdbEnabled(): boolean {
  return apiKey() !== null;
}

/* ---------------------------- raw TMDB shapes ---------------------------- */

interface TmdbMovie {
  id: number;
  title: string;
  overview: string;
  poster_path: string | null;
  backdrop_path: string | null;
  release_date?: string;
  vote_average: number;
  vote_count: number;
  genre_ids?: number[];
  genres?: { id: number; name: string }[];
  original_language: string;
  popularity: number;
}

interface TmdbDetails extends TmdbMovie {
  tagline: string;
  runtime: number | null;
  credits?: {
    cast: { id: number; name: string; character: string; profile_path: string | null }[];
    crew: { job: string; name: string }[];
  };
  videos?: { results: { key: string; site: string; type: string; official: boolean }[] };
  recommendations?: { results: TmdbMovie[] };
  similar?: { results: TmdbMovie[] };
}

interface TmdbList {
  page: number;
  total_pages: number;
  results: TmdbMovie[];
}

/* ------------------------------ transport ------------------------------- */

async function tmdb<T>(path: string, params: Record<string, string | number | undefined> = {}): Promise<T> {
  const key = apiKey();
  if (!key) throw new Error("TMDB key missing");

  const url = new URL(API + path);
  const headers: Record<string, string> = { accept: "application/json" };
  // v4 read-access tokens are JWTs; v3 keys are 32-char hex strings.
  if (key.startsWith("eyJ")) headers.Authorization = `Bearer ${key}`;
  else url.searchParams.set("api_key", key);
  url.searchParams.set("language", "en-US");
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== "") url.searchParams.set(k, String(v));
  }

  const res = await fetch(url, { headers, next: { revalidate: 3600 } });
  if (!res.ok) throw new Error(`TMDB ${res.status} on ${path}`);
  return (await res.json()) as T;
}

/** Run a TMDB call and fall back to mock data on missing key or any failure. */
async function withFallback<T>(live: () => Promise<T>, fallback: () => T): Promise<T> {
  if (!isTmdbEnabled()) return fallback();
  try {
    return await live();
  } catch (err) {
    console.warn("[tmdb] falling back to mock data:", (err as Error).message);
    return fallback();
  }
}

/* ------------------------------ mapping -------------------------------- */

export function imageUrl(path: string | null, size: "w185" | "w342" | "w500" | "w780" | "w1280" | "original") {
  return path ? `${IMG}/${size}${path}` : null;
}

function mapMovie(m: TmdbMovie): Movie {
  const year = m.release_date ? Number(m.release_date.slice(0, 4)) || null : null;
  return {
    id: m.id,
    title: m.title,
    overview: m.overview,
    posterUrl: imageUrl(m.poster_path, "w500"),
    backdropUrl: imageUrl(m.backdrop_path, "w1280"),
    releaseDate: m.release_date ?? "",
    year,
    rating: Math.round(m.vote_average * 10) / 10,
    voteCount: m.vote_count,
    genreIds: m.genre_ids ?? m.genres?.map((g) => g.id) ?? [],
    originalLanguage: m.original_language,
    popularity: m.popularity,
    ...deriveAvailability(m.id),
  };
}

const mapList = (l: TmdbList) => l.results.filter((m) => m.poster_path).map(mapMovie);

/* ------------------------------ public API ------------------------------ */

export async function getHomeData(): Promise<{ hero: Movie; rows: MovieRowData[]; live: boolean }> {
  return withFallback<{ hero: Movie; rows: MovieRowData[]; live: boolean }>(
    async () => {
      const [trending, topRated, popular, action, scifi, drama] = await Promise.all([
        tmdb<TmdbList>("/trending/movie/week"),
        tmdb<TmdbList>("/movie/top_rated"),
        tmdb<TmdbList>("/movie/popular"),
        tmdb<TmdbList>("/discover/movie", { with_genres: GENRE_IDS.action, sort_by: "popularity.desc" }),
        tmdb<TmdbList>("/discover/movie", { with_genres: GENRE_IDS.scifi, sort_by: "popularity.desc" }),
        tmdb<TmdbList>("/discover/movie", { with_genres: GENRE_IDS.drama, sort_by: "popularity.desc" }),
      ]);
      const trend = mapList(trending);
      const pop = mapList(popular);
      return {
        hero: trend.find((m) => m.backdropUrl) ?? trend[0],
        rows: buildRows(trend, mapList(topRated), pop, mapList(action), mapList(scifi), mapList(drama)),
        live: true,
      };
    },
    () => {
      const trend = mock.trending();
      return {
        hero: trend[0],
        rows: buildRows(
          trend,
          mock.topRated(),
          mock.popular(),
          mock.byGenre(GENRE_IDS.action),
          mock.byGenre(GENRE_IDS.scifi),
          mock.byGenre(GENRE_IDS.drama),
        ),
        live: false,
      };
    },
  );
}

function buildRows(
  trending: Movie[],
  topRated: Movie[],
  popular: Movie[],
  action: Movie[],
  scifi: Movie[],
  drama: Movie[],
): MovieRowData[] {
  const dubbed = [...popular, ...trending]
    .filter((m, i, arr) => arr.findIndex((x) => x.id === m.id) === i)
    .filter((m) => m.dubs.length >= 4)
    .slice(0, 16);
  return [
    { id: "trending", title: "Trending Now", movies: trending },
    { id: "dubbed", title: "Popular Dubbed Movies", movies: dubbed, showLanguages: true },
    { id: "top-rated", title: "Top Rated", movies: topRated },
    { id: "popular", title: "Popular on CineDub", movies: popular },
    { id: "action", title: "Action", movies: action },
    { id: "scifi", title: "Sci-Fi", movies: scifi },
    { id: "drama", title: "Drama", movies: drama },
  ].filter((r) => r.movies.length > 0);
}

export async function getMovieDetails(id: number): Promise<MovieDetails | null> {
  if (!Number.isFinite(id) || id <= 0) return null;
  if (isMockId(id)) return getMockDetails(id);
  if (!isTmdbEnabled()) return null;
  try {
    const d = await tmdb<TmdbDetails>(`/movie/${id}`, {
      append_to_response: "credits,videos,recommendations,similar",
    });
    const base = mapMovie(d);
    const videos = d.videos?.results.filter((v) => v.site === "YouTube") ?? [];
    const trailer =
      videos.find((v) => v.type === "Trailer" && v.official) ??
      videos.find((v) => v.type === "Trailer") ??
      videos.find((v) => v.type === "Teaser") ??
      videos[0];
    const recs = d.recommendations?.results.length ? d.recommendations.results : d.similar?.results ?? [];
    return {
      ...base,
      tagline: d.tagline,
      runtime: d.runtime,
      genres: d.genres ?? [],
      cast: (d.credits?.cast ?? []).slice(0, 18).map((c) => ({
        id: c.id,
        name: c.name,
        character: c.character,
        profileUrl: imageUrl(c.profile_path, "w185"),
      })),
      director: d.credits?.crew.find((c) => c.job === "Director")?.name ?? null,
      trailerKey: trailer?.key ?? null,
      recommendations: recs.filter((m) => m.poster_path).slice(0, 14).map(mapMovie),
    };
  } catch (err) {
    console.warn("[tmdb] details failed:", (err as Error).message);
    return null;
  }
}

export async function searchMovies(filters: SearchFilters): Promise<Movie[]> {
  const q = filters.query.trim();
  if (!q) return [];
  const results = await withFallback(
    async () => {
      const [p1, p2] = await Promise.all([
        tmdb<TmdbList>("/search/movie", { query: q, include_adult: "false", page: 1 }),
        tmdb<TmdbList>("/search/movie", { query: q, include_adult: "false", page: 2 }).catch(() => null),
      ]);
      return [...mapList(p1), ...(p2 ? mapList(p2) : [])];
    },
    () => mock.search(q),
  );
  return results.filter(
    (m) =>
      (!filters.genre || m.genreIds.includes(filters.genre)) &&
      (!filters.language || m.originalLanguage === filters.language),
  );
}

type DiscoverResult = { movies: Movie[]; page: number; totalPages: number; live: boolean };

export async function discoverMovies(
  filters: BrowseFilters,
): Promise<DiscoverResult> {
  const page = Math.max(1, filters.page ?? 1);
  const applyLocal = (list: Movie[]) =>
    list.filter(
      (m) => (!filters.dub || m.dubs.includes(filters.dub)) && (!filters.sub || m.subtitles.includes(filters.sub)),
    );

  return withFallback<DiscoverResult>(
    async () => {
      const params = {
        sort_by: "popularity.desc",
        include_adult: "false",
        "vote_count.gte": 50,
        with_genres: filters.genre,
        primary_release_year: filters.year,
      };
      // Dub/subtitle filters are applied after fetching, so pull two TMDB pages per view.
      const [a, b] = await Promise.all([
        tmdb<TmdbList>("/discover/movie", { ...params, page: page * 2 - 1 }),
        tmdb<TmdbList>("/discover/movie", { ...params, page: page * 2 }).catch(() => null),
      ]);
      const movies = applyLocal([...mapList(a), ...(b ? mapList(b) : [])]);
      return { movies, page, totalPages: Math.min(250, Math.ceil(a.total_pages / 2)), live: true };
    },
    () => {
      const all = applyLocal(
        MOCK_MOVIES.filter(
          (m) => (!filters.genre || m.genreIds.includes(filters.genre)) && (!filters.year || m.year === filters.year),
        ),
      ).sort((x, y) => y.popularity - x.popularity);
      return { movies: all, page: 1, totalPages: 1, live: false };
    },
  );
}

export { GENRES };
