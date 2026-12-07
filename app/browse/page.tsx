import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ChevronLeft, ChevronRight, SearchX } from "lucide-react";
import type { DubLang, SubLang } from "@/types/movie";
import { discoverMovies } from "@/lib/tmdb";
import { DUB_LANGUAGES, SUB_LANGUAGES } from "@/lib/languages";
import { genreName } from "@/lib/genres";
import BrowseFilters from "@/components/BrowseFilters";
import MovieGrid from "@/components/MovieGrid";

export const metadata: Metadata = { title: "Browse" };

type SP = Record<string, string | string[] | undefined>;

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

export default async function BrowsePage({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams;
  const genre = Number(one(sp.genre)) || undefined;
  const year = Number(one(sp.year)) || undefined;
  const dubRaw = one(sp.dub);
  const subRaw = one(sp.sub);
  const dub = DUB_LANGUAGES.some((l) => l.code === dubRaw) ? (dubRaw as DubLang) : undefined;
  const sub = SUB_LANGUAGES.some((l) => l.code === subRaw) ? (subRaw as SubLang) : undefined;
  const page = Math.max(1, Number(one(sp.page)) || 1);

  const { movies, totalPages } = await discoverMovies({ genre, year, dub, sub, page });

  const pageHref = (p: number) => {
    const q = new URLSearchParams();
    for (const [k, v] of Object.entries({ genre, year, dub, sub })) if (v) q.set(k, String(v));
    if (p > 1) q.set("page", String(p));
    return `/browse${q.size ? `?${q}` : ""}`;
  };

  const heading = [genre ? genreName(genre) : "All Movies", year && `from ${year}`].filter(Boolean).join(" ");

  return (
    <div className="mx-auto max-w-[1600px] px-4 pt-20 sm:px-6 sm:pt-24 lg:px-10">
      <h1 className="text-3xl font-black tracking-tight sm:text-4xl">Browse</h1>
      <p className="mt-1 text-sm text-white/55">Filter by genre, release year, dubbed audio and subtitles.</p>

      <div className="mt-6">
        <Suspense fallback={<div className="h-24" />}>
          <BrowseFilters />
        </Suspense>
      </div>

      <div className="mt-8 mb-4 flex items-baseline justify-between">
        <h2 className="text-lg font-bold">{heading}</h2>
        <p className="text-xs text-white/45">{movies.length} titles</p>
      </div>

      {movies.length > 0 ? (
        <MovieGrid movies={movies} />
      ) : (
        <div className="flex flex-col items-center gap-3 py-24 text-center text-white/55">
          <SearchX className="h-10 w-10" />
          <p>No movies match these filters.</p>
          <Link href="/browse" className="text-sm font-semibold text-brand-light hover:underline">
            Reset filters
          </Link>
        </div>
      )}

      {totalPages > 1 && (
        <nav className="mt-10 flex items-center justify-center gap-3" aria-label="Pagination">
          {page > 1 && (
            <Link href={pageHref(page - 1)} className="flex items-center gap-1 rounded-full bg-card px-4 py-2 text-sm ring-1 ring-white/10 hover:bg-card-hover">
              <ChevronLeft className="h-4 w-4" /> Prev
            </Link>
          )}
          <span className="text-sm text-white/55 tabular-nums">
            Page {page} of {totalPages}
          </span>
          {page < totalPages && (
            <Link href={pageHref(page + 1)} className="flex items-center gap-1 rounded-full bg-card px-4 py-2 text-sm ring-1 ring-white/10 hover:bg-card-hover">
              Next <ChevronRight className="h-4 w-4" />
            </Link>
          )}
        </nav>
      )}
    </div>
  );
}
