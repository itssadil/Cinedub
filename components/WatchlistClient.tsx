"use client";

import Link from "next/link";
import { Bookmark, Trash2 } from "lucide-react";
import type { Movie } from "@/types/movie";
import { useProgress, useWatchlist, type SavedMovie } from "@/lib/storage";
import ContinueWatchingRow from "./ContinueWatchingRow";
import MovieGrid from "./MovieGrid";

const toMovie = (m: SavedMovie): Movie => ({
  ...m,
  overview: "",
  releaseDate: "",
  voteCount: 0,
  originalLanguage: "en",
  popularity: 0,
});

export default function WatchlistClient() {
  const { list, clear } = useWatchlist();
  const { entries, clear: clearProgress } = useProgress();

  return (
    <div className="space-y-12">
      <div className="-mx-4 sm:-mx-6 lg:-mx-10">
        {entries.length > 0 && (
          <div className="mb-2 flex justify-end px-4 sm:px-6 lg:px-10">
            <button type="button" onClick={clearProgress} className="text-xs text-white/45 hover:text-white">
              Clear history
            </button>
          </div>
        )}
        <ContinueWatchingRow />
      </div>

      <section>
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-bold sm:text-xl">
            My List <span className="ml-1 text-sm font-normal text-white/45">{list.length}</span>
          </h2>
          {list.length > 0 && (
            <button
              type="button"
              onClick={() => {
                if (confirm("Remove all titles from My List?")) clear();
              }}
              className="flex items-center gap-1.5 text-xs text-white/45 hover:text-white"
            >
              <Trash2 className="h-3.5 w-3.5" /> Clear all
            </button>
          )}
        </div>
        {list.length > 0 ? (
          <MovieGrid movies={list.map(toMovie)} />
        ) : (
          <div className="flex flex-col items-center gap-4 rounded-2xl border border-dashed border-white/10 py-20 text-center">
            <Bookmark className="h-10 w-10 text-white/25" />
            <div>
              <p className="font-semibold">Your list is empty</p>
              <p className="mt-1 text-sm text-white/50">Tap the + on any movie to save it for later.</p>
            </div>
            <Link href="/browse" className="rounded-full bg-white px-5 py-2 text-sm font-semibold text-black hover:bg-white/90">
              Browse movies
            </Link>
          </div>
        )}
      </section>
    </div>
  );
}
