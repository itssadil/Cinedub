import Link from "next/link";
import { Star } from "lucide-react";
import type { Movie } from "@/types/movie";
import MovieImage from "./MovieImage";
import LanguageBadges from "./LanguageBadges";
import WatchlistButton from "./WatchlistButton";
import { cn } from "@/lib/utils";

export default function MovieCard({
  movie,
  showLanguages,
  className,
}: {
  movie: Movie;
  showLanguages?: boolean;
  className?: string;
}) {
  return (
    <Link
      href={`/movie/${movie.id}`}
      className={cn("group/card relative block focus:outline-none", className)}
      aria-label={`${movie.title}${movie.year ? ` (${movie.year})` : ""}`}
    >
      <div className="relative aspect-[2/3] overflow-hidden rounded-lg bg-card ring-1 ring-white/5 transition duration-300 group-hover/card:-translate-y-1 group-hover/card:shadow-2xl group-hover/card:shadow-black/60 group-hover/card:ring-white/25 group-focus-visible/card:ring-2 group-focus-visible/card:ring-brand">
        <MovieImage
          src={movie.posterUrl}
          alt={movie.title}
          seed={movie.id}
          className="transition duration-500 group-hover/card:scale-105"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/10 to-transparent opacity-0 transition group-hover/card:opacity-100" />
        {showLanguages && (
          <LanguageBadges langs={movie.dubs} className="absolute top-2 left-2" />
        )}
        <WatchlistButton
          movie={movie}
          variant="icon"
          className="absolute top-2 right-2 opacity-100 transition md:opacity-0 md:group-hover/card:opacity-100"
        />
        <div className="absolute inset-x-0 bottom-0 translate-y-2 p-2.5 opacity-0 transition group-hover/card:translate-y-0 group-hover/card:opacity-100">
          <p className="flex items-center gap-1 text-xs font-semibold text-white">
            <Star className="h-3.5 w-3.5 fill-gold text-gold" />
            {movie.rating.toFixed(1)}
            {movie.year && <span className="ml-1 font-normal text-white/60">{movie.year}</span>}
          </p>
        </div>
      </div>
      <p className="mt-2 truncate text-sm font-medium text-white/85 group-hover/card:text-white">{movie.title}</p>
    </Link>
  );
}
