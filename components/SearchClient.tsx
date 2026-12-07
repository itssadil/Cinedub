"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { LoaderCircle, Search, SearchX, X } from "lucide-react";
import type { Movie } from "@/types/movie";
import { GENRES } from "@/lib/genres";
import { ORIGINAL_LANGUAGES } from "@/lib/languages";
import { useDebounce } from "@/lib/useDebounce";
import { cn } from "@/lib/utils";
import MovieGrid, { MovieGridSkeleton } from "./MovieGrid";

const SUGGESTIONS = ["Sintel", "Steel", "Orbit", "Monsoon", "Dragon", "Space", "Love"];

export default function SearchClient() {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const inputRef = useRef<HTMLInputElement>(null);

  const [query, setQuery] = useState(params.get("q") ?? "");
  const [genre, setGenre] = useState(params.get("genre") ?? "");
  const [lang, setLang] = useState(params.get("lang") ?? "");
  const [results, setResults] = useState<Movie[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(false);
  const [searched, setSearched] = useState("");

  const debounced = useDebounce(query.trim(), 350);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  useEffect(() => {
    // Keep the URL shareable without adding history entries per keystroke.
    const q = new URLSearchParams();
    if (debounced) q.set("q", debounced);
    if (genre) q.set("genre", genre);
    if (lang) q.set("lang", lang);
    router.replace(`${pathname}${q.size ? `?${q}` : ""}`, { scroll: false });

    if (!debounced) {
      setResults([]);
      setSearched("");
      setLoading(false);
      return;
    }
    const ctrl = new AbortController();
    setLoading(true);
    setError(false);
    fetch(`/api/search?${q}`, { signal: ctrl.signal })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then((data: { results: Movie[] }) => {
        setResults(data.results);
        setSearched(debounced);
        setLoading(false);
      })
      .catch((e: Error) => {
        if (e.name === "AbortError") return;
        setError(true);
        setLoading(false);
      });
    return () => ctrl.abort();
  }, [debounced, genre, lang, pathname, router]);

  return (
    <div>
      <div className="relative">
        <Search className="pointer-events-none absolute top-1/2 left-4 h-5 w-5 -translate-y-1/2 text-white/45" />
        <input
          ref={inputRef}
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search movies…"
          aria-label="Search movies"
          enterKeyHint="search"
          className="h-14 w-full rounded-2xl border border-white/10 bg-card pr-12 pl-12 text-base placeholder:text-white/35 focus:border-white/30 focus:outline-none sm:text-lg [&::-webkit-search-cancel-button]:hidden"
        />
        {loading ? (
          <LoaderCircle className="absolute top-1/2 right-4 h-5 w-5 -translate-y-1/2 animate-spin text-white/50" />
        ) : (
          query && (
            <button
              type="button"
              onClick={() => {
                setQuery("");
                inputRef.current?.focus();
              }}
              className="absolute top-1/2 right-3 -translate-y-1/2 rounded-full p-1.5 text-white/50 hover:bg-white/10 hover:text-white"
              aria-label="Clear search"
            >
              <X className="h-4 w-4" />
            </button>
          )
        )}
      </div>

      <div className="mt-3 flex flex-wrap gap-2">
        <Select value={genre} onChange={setGenre} label="Genre">
          <option value="">All genres</option>
          {GENRES.map((g) => (
            <option key={g.id} value={g.id}>
              {g.name}
            </option>
          ))}
        </Select>
        <Select value={lang} onChange={setLang} label="Original language">
          <option value="">Any language</option>
          {ORIGINAL_LANGUAGES.map((l) => (
            <option key={l.code} value={l.code}>
              {l.name}
            </option>
          ))}
        </Select>
      </div>

      <div className="mt-8">
        {!debounced ? (
          <div>
            <p className="text-sm text-white/50">Try searching for</p>
            <div className="mt-3 flex flex-wrap gap-2">
              {SUGGESTIONS.map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setQuery(s)}
                  className="rounded-full bg-white/5 px-4 py-1.5 text-sm text-white/75 ring-1 ring-white/10 hover:bg-white/10 hover:text-white"
                >
                  {s}
                </button>
              ))}
            </div>
          </div>
        ) : loading && searched !== debounced ? (
          <MovieGridSkeleton count={12} />
        ) : error ? (
          <p className="py-16 text-center text-white/55">Search failed. Please try again.</p>
        ) : results.length === 0 ? (
          <div className="flex flex-col items-center gap-3 py-20 text-center text-white/55">
            <SearchX className="h-10 w-10" />
            <p>
              No results for <span className="font-semibold text-white">“{searched}”</span>
              {(genre || lang) && " with these filters"}.
            </p>
          </div>
        ) : (
          <>
            <p className="mb-4 text-sm text-white/50">
              {results.length} result{results.length === 1 ? "" : "s"} for{" "}
              <span className="font-semibold text-white">“{searched}”</span>
            </p>
            <MovieGrid movies={results} />
          </>
        )}
      </div>
    </div>
  );
}

function Select({
  value,
  onChange,
  label,
  children,
}: {
  value: string;
  onChange: (v: string) => void;
  label: string;
  children: React.ReactNode;
}) {
  return (
    <select
      aria-label={label}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className={cn(
        "h-9 rounded-full border bg-card px-3 text-sm focus:outline-none",
        value ? "border-brand/60 text-white" : "border-white/10 text-white/70",
      )}
    >
      {children}
    </select>
  );
}
