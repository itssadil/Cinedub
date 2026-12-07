"use client";

import { Check, Plus } from "lucide-react";
import type { Movie } from "@/types/movie";
import { toSaved, useWatchlist } from "@/lib/storage";
import { cn } from "@/lib/utils";

export default function WatchlistButton({
  movie,
  variant = "pill",
  className,
}: {
  movie: Movie;
  variant?: "pill" | "icon";
  className?: string;
}) {
  const { has, toggle } = useWatchlist();
  const saved = has(movie.id);
  const label = saved ? "In My List" : "My List";

  const onClick = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    toggle(toSaved(movie));
  };

  if (variant === "icon") {
    return (
      <button
        type="button"
        onClick={onClick}
        aria-label={saved ? "Remove from My List" : "Add to My List"}
        aria-pressed={saved}
        className={cn(
          "flex h-8 w-8 items-center justify-center rounded-full border backdrop-blur-md transition active:scale-90",
          saved ? "border-white bg-white text-black" : "border-white/40 bg-black/50 text-white hover:border-white",
          className,
        )}
      >
        {saved ? <Check className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={saved}
      className={cn(
        "inline-flex h-11 items-center gap-2 rounded-full px-5 text-sm font-semibold backdrop-blur-md transition active:scale-95 sm:h-12 sm:px-6 sm:text-base",
        saved ? "bg-white/90 text-black hover:bg-white" : "glass text-white hover:bg-white/15",
        className,
      )}
    >
      {saved ? <Check className="h-5 w-5" /> : <Plus className="h-5 w-5" />}
      {label}
    </button>
  );
}
