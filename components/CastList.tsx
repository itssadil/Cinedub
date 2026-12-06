import { User } from "lucide-react";
import type { CastMember } from "@/types/movie";
import ScrollRow from "./ScrollRow";

export default function CastList({ cast }: { cast: CastMember[] }) {
  if (cast.length === 0) return null;
  return (
    <section aria-labelledby="cast-heading">
      <h2 id="cast-heading" className="px-4 text-lg font-bold sm:px-6 sm:text-xl lg:px-10">
        Cast
      </h2>
      <ScrollRow>
        {cast.map((c) => (
          <div key={c.id} className="w-24 shrink-0 snap-start text-center sm:w-28">
            <div className="mx-auto h-24 w-24 overflow-hidden rounded-full bg-card ring-1 ring-white/10 sm:h-28 sm:w-28">
              {c.profileUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={c.profileUrl} alt={c.name} loading="lazy" className="h-full w-full object-cover" />
              ) : (
                <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-white/10 to-transparent">
                  <User className="h-10 w-10 text-white/30" />
                </div>
              )}
            </div>
            <p className="mt-2 line-clamp-2 text-xs font-semibold sm:text-sm">{c.name}</p>
            <p className="line-clamp-2 text-[11px] text-white/50 sm:text-xs">{c.character}</p>
          </div>
        ))}
      </ScrollRow>
    </section>
  );
}
