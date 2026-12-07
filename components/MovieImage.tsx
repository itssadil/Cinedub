import { Film } from "lucide-react";
import { cn, gradientFor } from "@/lib/utils";

interface Props {
  src: string | null;
  alt: string;
  seed: number;
  variant?: "poster" | "backdrop";
  className?: string;
  priority?: boolean;
}

/** Artwork with a typographic gradient fallback (used in offline/mock mode). */
export default function MovieImage({ src, alt, seed, variant = "poster", className, priority }: Props) {
  if (src) {
    return (
      // TMDB already serves sized, optimized images; a plain <img> avoids proxying them.
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={src}
        alt={alt}
        loading={priority ? "eager" : "lazy"}
        fetchPriority={priority ? "high" : undefined}
        decoding="async"
        className={cn("h-full w-full object-cover", className)}
      />
    );
  }
  return (
    <div
      role="img"
      aria-label={alt}
      className={cn("relative flex h-full w-full overflow-hidden", className)}
      style={{ background: gradientFor(seed) }}
    >
      <div className="absolute inset-0 opacity-[0.07] [background-image:radial-gradient(#fff_1px,transparent_1px)] [background-size:14px_14px]" />
      <Film className="absolute -right-4 -bottom-4 h-1/2 w-1/2 rotate-12 text-white/10" />
      {variant === "poster" && (
        <div className="relative mt-auto p-3">
          <p className="text-[10px] font-semibold tracking-[0.2em] text-white/50 uppercase">CineDub</p>
          <p className="mt-1 line-clamp-3 text-base leading-tight font-black text-white sm:text-lg">{alt}</p>
        </div>
      )}
    </div>
  );
}
