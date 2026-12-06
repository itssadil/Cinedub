import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { AudioLines, Calendar, Clock, Star, Subtitles } from "lucide-react";
import { getMovieDetails } from "@/lib/tmdb";
import { audioOptionsFor, streamFor, subtitleOptionsFor } from "@/lib/streams";
import { DUB_LANGUAGES, languageName, SUB_LANGUAGES } from "@/lib/languages";
import { formatRuntime } from "@/lib/utils";
import WatchSection from "@/components/WatchSection";
import MovieImage from "@/components/MovieImage";
import WatchlistButton from "@/components/WatchlistButton";
import CastList from "@/components/CastList";
import MovieRow from "@/components/MovieRow";

interface PageProps {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ play?: string }>;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { id } = await params;
  const movie = await getMovieDetails(Number(id));
  if (!movie) return { title: "Movie not found" };
  return { title: movie.title, description: movie.overview.slice(0, 160) };
}

export default async function MoviePage({ params, searchParams }: PageProps) {
  const [{ id }, { play }] = await Promise.all([params, searchParams]);
  const movie = await getMovieDetails(Number(id));
  if (!movie) notFound();

  const audioTracks = audioOptionsFor(movie);
  const subtitleTracks = subtitleOptionsFor(movie);
  const stream = streamFor(movie);

  return (
    <div className="pt-14 sm:pt-16">
      <WatchSection
        movie={movie}
        stream={stream}
        audioTracks={audioTracks}
        subtitleTracks={subtitleTracks}
        autoPlay={play === "1"}
      />

      {/* Backdrop wash behind the details */}
      <div className="relative">
        {movie.backdropUrl && (
          <div className="pointer-events-none absolute inset-x-0 top-0 h-[480px] overflow-hidden opacity-25">
            <MovieImage src={movie.backdropUrl} alt="" seed={movie.id} variant="backdrop" className="blur-2xl" />
            <div className="absolute inset-0 bg-gradient-to-b from-transparent to-bg" />
          </div>
        )}

        <div className="relative mx-auto grid max-w-[1400px] gap-8 px-4 pt-6 sm:px-6 md:grid-cols-[220px_1fr] lg:px-10 lg:pt-10">
          <div className="hidden md:block">
            <div className="aspect-[2/3] overflow-hidden rounded-xl shadow-2xl ring-1 ring-white/10">
              <MovieImage src={movie.posterUrl} alt={movie.title} seed={movie.id} />
            </div>
          </div>

          <div className="min-w-0">
            <h1 className="text-3xl font-black tracking-tight sm:text-4xl lg:text-5xl">{movie.title}</h1>
            {movie.tagline && <p className="mt-2 text-white/55 italic">{movie.tagline}</p>}

            <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-white/75">
              <span className="flex items-center gap-1.5 font-semibold text-white">
                <Star className="h-4 w-4 fill-gold text-gold" />
                {movie.rating.toFixed(1)}
                <span className="font-normal text-white/45">({movie.voteCount.toLocaleString()})</span>
              </span>
              {movie.year && (
                <span className="flex items-center gap-1.5">
                  <Calendar className="h-4 w-4 text-white/45" /> {movie.year}
                </span>
              )}
              {movie.runtime ? (
                <span className="flex items-center gap-1.5">
                  <Clock className="h-4 w-4 text-white/45" /> {formatRuntime(movie.runtime)}
                </span>
              ) : null}
              <span className="rounded border border-white/20 px-1.5 text-xs uppercase">
                {languageName(movie.originalLanguage)}
              </span>
            </div>

            <div className="mt-4 flex flex-wrap gap-2">
              {movie.genres.map((g) => (
                <a
                  key={g.id}
                  href={`/browse?genre=${g.id}`}
                  className="rounded-full bg-white/5 px-3 py-1 text-xs font-medium text-white/80 ring-1 ring-white/10 transition hover:bg-white/10"
                >
                  {g.name}
                </a>
              ))}
            </div>

            <p className="mt-5 max-w-3xl leading-relaxed text-white/80">{movie.overview}</p>
            {movie.director && (
              <p className="mt-3 text-sm text-white/55">
                Directed by <span className="font-medium text-white/85">{movie.director}</span>
              </p>
            )}

            <div className="mt-6 grid max-w-3xl gap-3 sm:grid-cols-2">
              <div className="rounded-xl border border-line bg-card/80 p-4">
                <p className="flex items-center gap-2 text-xs font-semibold tracking-wider text-white/45 uppercase">
                  <AudioLines className="h-4 w-4 text-brand" /> Audio & Dubs
                </p>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {DUB_LANGUAGES.filter((l) => movie.dubs.includes(l.code)).map((l) => (
                    <span key={l.code} className="rounded-md bg-white/5 px-2 py-1 text-xs">
                      {l.name} <span className="text-white/40">{l.native !== l.name ? l.native : ""}</span>
                    </span>
                  ))}
                </div>
              </div>
              <div className="rounded-xl border border-line bg-card/80 p-4">
                <p className="flex items-center gap-2 text-xs font-semibold tracking-wider text-white/45 uppercase">
                  <Subtitles className="h-4 w-4 text-brand" /> Subtitles
                </p>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {SUB_LANGUAGES.filter((l) => movie.subtitles.includes(l.code)).map((l) => (
                    <span key={l.code} className="rounded-md bg-white/5 px-2 py-1 text-xs">
                      {l.name}
                    </span>
                  ))}
                </div>
              </div>
            </div>

            <div className="mt-6">
              <WatchlistButton movie={movie} />
            </div>
          </div>
        </div>

        <div className="relative mt-10 space-y-10">
          <CastList cast={movie.cast} />
          {movie.recommendations.length > 0 && (
            <MovieRow row={{ id: "recs", title: "You May Also Like", movies: movie.recommendations }} />
          )}
        </div>
      </div>
    </div>
  );
}
