import { KeyRound } from "lucide-react";

export default function DemoBanner() {
  return (
    <div className="mx-4 rounded-xl border border-amber-400/20 bg-amber-400/5 px-4 py-3 text-xs text-amber-100/80 sm:mx-6 sm:text-sm lg:mx-10">
      <p className="flex items-start gap-2">
        <KeyRound className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" />
        <span>
          <strong className="text-amber-200">Demo catalogue.</strong> Add <code className="rounded bg-black/40 px-1">NEXT_PUBLIC_TMDB_API_KEY</code> to{" "}
          <code className="rounded bg-black/40 px-1">.env.local</code> and restart to load live TMDB movies. Playback, dubs and subtitles already work.
        </span>
      </p>
    </div>
  );
}
