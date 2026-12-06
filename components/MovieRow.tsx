import { Languages } from "lucide-react";
import type { MovieRowData } from "@/types/movie";
import MovieCard from "./MovieCard";
import ScrollRow from "./ScrollRow";

export default function MovieRow({ row }: { row: MovieRowData }) {
  return (
    <section className="animate-fade-in" aria-labelledby={`row-${row.id}`}>
      <h2
        id={`row-${row.id}`}
        className="flex items-center gap-2 px-4 text-lg font-bold tracking-tight sm:px-6 sm:text-xl lg:px-10"
      >
        {row.showLanguages && <Languages className="h-5 w-5 text-brand" />}
        {row.title}
        {row.showLanguages && (
          <span className="rounded-full bg-brand/15 px-2 py-0.5 text-[10px] font-semibold tracking-wide text-brand-light uppercase">
            Multi-audio
          </span>
        )}
      </h2>
      <ScrollRow>
        {row.movies.map((m) => (
          <MovieCard
            key={m.id}
            movie={m}
            showLanguages={row.showLanguages}
            className="w-[34vw] shrink-0 snap-start sm:w-[24vw] md:w-[18vw] lg:w-[14vw] xl:w-[12vw] 2xl:w-[10.5vw]"
          />
        ))}
      </ScrollRow>
    </section>
  );
}
