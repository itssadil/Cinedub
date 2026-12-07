import { MovieGridSkeleton } from "@/components/MovieGrid";

export default function Loading() {
  return (
    <div className="mx-auto max-w-[1600px] px-4 pt-20 sm:px-6 sm:pt-24 lg:px-10">
      <div className="skeleton h-9 w-40 rounded" />
      <div className="skeleton mt-6 h-24 rounded-xl" />
      <div className="mt-10">
        <MovieGridSkeleton />
      </div>
    </div>
  );
}
