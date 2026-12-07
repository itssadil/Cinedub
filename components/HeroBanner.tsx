import Link from "next/link";
import { Info, Play, Star } from "lucide-react";
import type { Movie } from "@/types/movie";
import MovieImage from "./MovieImage";
import LanguageBadges from "./LanguageBadges";
import { genreName } from "@/lib/genres";

export default function HeroBanner({ movie }: { movie: Movie }) {
  return (
    <section className="relative h-[78vh] min-h-[480px] w-full overflow-hidden sm:h-[85vh] md:min-h-[560px]">
      <div className="absolute inset-0">
        <MovieImage
          src={movie.backdropUrl ?? movie.posterUrl}
          alt={movie.title}
          seed={movie.id}
          variant="backdrop"
          priority
          className="object-[center_20%]"
        />
      </div>
      <div className="absolute inset-0 bg-gradient-to-r from-bg via-bg/60 to-transparent" />
      <div className="absolute inset-0 bg-gradient-to-t from-bg via-bg/20 to-black/40" />

      <div className="relative mx-auto flex h-full max-w-[1600px] flex-col justify-end px-4 pb-14 sm:px-6 sm:pb-20 lg:px-10">
        <div className="max-w-2xl animate-fade-in">
          <p className="mb-3 inline-flex items-center gap-2 text-xs font-semibold tracking-[0.25em] text-brand-light uppercase">
            <span className="h-px w-6 bg-brand" /> Spotlight
          </p>
          <h1 className="text-4xl leading-[1.05] font-black tracking-tight text-balance drop-shadow-2xl sm:text-5xl lg:text-7xl">
            {movie.title}
          </h1>
          <div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-2 text-sm text-white/80">
            <span className="flex items-center gap-1 font-semibold text-white">
              <Star className="h-4 w-4 fill-gold text-gold" />
              {movie.rating.toFixed(1)}
            </span>
            {movie.year && <span>{movie.year}</span>}
            {movie.genreIds.slice(0, 3).map((g) => (
              <span key={g} className="rounded-full border border-white/20 px-2 py-0.5 text-xs">
                {genreName(g)}
              </span>
            ))}
            <LanguageBadges langs={movie.dubs} />
          </div>
          <p className="mt-4 line-clamp-3 max-w-xl text-sm leading-relaxed text-white/75 sm:text-base">
            {movie.overview}
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Link
              href={`/movie/${movie.id}?play=1`}
              className="inline-flex h-11 items-center gap-2 rounded-full bg-white px-6 text-sm font-bold text-black shadow-xl transition hover:bg-white/85 active:scale-95 sm:h-12 sm:px-8 sm:text-base"
            >
              <Play className="h-5 w-5 fill-black" /> Watch Now
            </Link>
            <Link
              href={`/movie/${movie.id}`}
              className="glass inline-flex h-11 items-center gap-2 rounded-full px-6 text-sm font-semibold text-white transition hover:bg-white/15 active:scale-95 sm:h-12 sm:px-8 sm:text-base"
            >
              <Info className="h-5 w-5" /> More Info
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
