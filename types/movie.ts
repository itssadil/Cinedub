export type DubLang = "en" | "hi" | "es" | "bn" | "ja";
export type SubLang = "en" | "es" | "hi" | "bn" | "ar";

export interface Genre {
  id: number;
  name: string;
}

export interface Movie {
  id: number;
  title: string;
  overview: string;
  posterUrl: string | null;
  backdropUrl: string | null;
  releaseDate: string;
  year: number | null;
  rating: number;
  voteCount: number;
  genreIds: number[];
  originalLanguage: string;
  popularity: number;
  /** Audio languages available for this title (original + dubs). */
  dubs: DubLang[];
  /** Subtitle languages available for this title. */
  subtitles: SubLang[];
}

export interface CastMember {
  id: number;
  name: string;
  character: string;
  profileUrl: string | null;
}

export interface MovieDetails extends Movie {
  tagline: string;
  runtime: number | null;
  genres: Genre[];
  cast: CastMember[];
  director: string | null;
  trailerKey: string | null;
  recommendations: Movie[];
}

export interface MovieRowData {
  id: string;
  title: string;
  movies: Movie[];
  showLanguages?: boolean;
}

export interface BrowseFilters {
  genre?: number;
  year?: number;
  dub?: DubLang;
  sub?: SubLang;
  page?: number;
}

export interface SearchFilters {
  query: string;
  genre?: number;
  language?: string;
}
