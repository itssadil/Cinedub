"use client";

import Link from "next/link";
import { Play, X } from "lucide-react";
import { useProgress } from "@/lib/storage";
import { formatTime } from "@/lib/utils";
import MovieImage from "./MovieImage";
import ScrollRow from "./ScrollRow";

export default function ContinueWatchingRow({ title = "Continue Watching" }: { title?: string }) {
  const { entries, remove } = useProgress();
  if (entries.length === 0) return null;

  return (
    <section aria-labelledby="row-continue" className="animate-fade-in">
      <h2 id="row-continue" className="px-4 text-lg font-bold tracking-tight sm:px-6 sm:text-xl lg:px-10">
        {title}
      </h2>
      <ScrollRow>
        {entries.map(({ movie, time, duration }) => {
          const pct = Math.min(100, (time / duration) * 100);
          return (
            <Link
              key={movie.id}
              href={`/movie/${movie.id}?play=1`}
              className="group/cw relative w-[70vw] shrink-0 snap-start sm:w-[42vw] md:w-[30vw] lg:w-[22vw] xl:w-[19vw]"
            >
              <div className="relative aspect-video overflow-hidden rounded-lg bg-card ring-1 ring-white/5 transition group-hover/cw:ring-white/25">
                <MovieImage src={movie.backdropUrl ?? movie.posterUrl} alt={movie.title} seed={movie.id} variant="backdrop" />
                <div className="absolute inset-0 bg-gradient-to-t from-black/90 to-transparent" />
                <span className="absolute top-1/2 left-1/2 flex h-12 w-12 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border border-white/60 bg-black/50 backdrop-blur transition group-hover/cw:scale-110 group-hover/cw:bg-brand">
                  <Play className="ml-0.5 h-5 w-5 fill-white" />
                </span>
                <button
                  type="button"
                  onClick={(e) => {
                    e.preventDefault();
                    remove(movie.id);
                  }}
                  aria-label={`Remove ${movie.title} from Continue Watching`}
                  className="absolute top-2 right-2 flex h-7 w-7 items-center justify-center rounded-full bg-black/60 text-white/80 opacity-100 transition hover:text-white md:opacity-0 md:group-hover/cw:opacity-100"
                >
                  <X className="h-4 w-4" />
                </button>
                <div className="absolute inset-x-3 bottom-2.5">
                  <p className="truncate text-sm font-semibold">{movie.title}</p>
                  <p className="text-[11px] text-white/60 tabular-nums">
                    {formatTime(time)} / {formatTime(duration)}
                  </p>
                </div>
                <div className="absolute inset-x-0 bottom-0 h-1 bg-white/20">
                  <div className="h-full bg-brand" style={{ width: `${pct}%` }} />
                </div>
              </div>
            </Link>
          );
        })}
      </ScrollRow>
    </section>
  );
}
