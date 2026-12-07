import type { Movie } from "@/types/movie";
import MovieCard from "./MovieCard";

export default function MovieGrid({ movies, showLanguages = true }: { movies: Movie[]; showLanguages?: boolean }) {
  return (
    <div className="grid grid-cols-3 gap-x-3 gap-y-5 sm:grid-cols-4 sm:gap-x-4 md:grid-cols-5 lg:grid-cols-6 2xl:grid-cols-8">
      {movies.map((m) => (
        <MovieCard key={m.id} movie={m} showLanguages={showLanguages} className="animate-fade-in" />
      ))}
    </div>
  );
}

export function MovieGridSkeleton({ count = 18 }: { count?: number }) {
  return (
    <div className="grid grid-cols-3 gap-x-3 gap-y-5 sm:grid-cols-4 sm:gap-x-4 md:grid-cols-5 lg:grid-cols-6 2xl:grid-cols-8">
      {Array.from({ length: count }, (_, i) => (
        <div key={i}>
          <div className="skeleton aspect-[2/3] rounded-lg" />
          <div className="skeleton mt-2 h-3.5 w-3/4 rounded" />
        </div>
      ))}
    </div>
  );
}
