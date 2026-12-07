"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Clapperboard, Radio, RotateCcw } from "lucide-react";
import type { MovieDetails } from "@/types/movie";
import type { AudioTrackOption, StreamSource, SubtitleTrackOption } from "@/types/player";
import VideoPlayer from "./VideoPlayer";
import { getProgress, saveProgress, toSaved } from "@/lib/storage";
import { cn, formatTime } from "@/lib/utils";

type Server = "hls" | "trailer";

interface Props {
  movie: MovieDetails;
  stream: StreamSource;
  audioTracks: AudioTrackOption[];
  subtitleTracks: SubtitleTrackOption[];
  autoPlay?: boolean;
}

export default function WatchSection({ movie, stream, audioTracks, subtitleTracks, autoPlay }: Props) {
  const [server, setServer] = useState<Server>("hls");
  const [start, setStart] = useState<number | null>(null);
  const [restartKey, setRestartKey] = useState(0);
  const ref = useRef<HTMLDivElement>(null);
  const saved = useMemo(() => toSaved(movie), [movie]);

  useEffect(() => {
    setStart(getProgress(movie.id)?.time ?? 0);
    if (autoPlay) ref.current?.scrollIntoView({ block: "start" });
  }, [movie.id, autoPlay]);

  const servers: { id: Server; label: string; sub: string; icon: typeof Radio; disabled?: boolean }[] = [
    { id: "hls", label: "Server 1", sub: "HLS Stream", icon: Radio },
    { id: "trailer", label: "Server 2", sub: "Trailer", icon: Clapperboard, disabled: !movie.trailerKey },
  ];

  return (
    <section ref={ref} className="scroll-mt-16 bg-black">
      <div className="mx-auto max-w-[1400px] lg:px-10 lg:pt-4">
        <div className="overflow-hidden bg-black lg:rounded-xl lg:ring-1 lg:ring-white/10">
          {server === "hls" ? (
            start === null ? (
              <div className="skeleton aspect-video w-full" />
            ) : (
              <VideoPlayer
                key={`${stream.id}-${restartKey}`}
                src={stream.hls}
                fallbackSrc={stream.mp4}
                poster={movie.backdropUrl}
                title={movie.title}
                audioTracks={audioTracks}
                subtitleTracks={subtitleTracks}
                startTime={start}
                autoPlay={autoPlay}
                onProgress={(t, d) => saveProgress(saved, t, d)}
              />
            )
          ) : (
            <div className="relative aspect-video w-full">
              {movie.trailerKey ? (
                <iframe
                  className="absolute inset-0 h-full w-full"
                  src={`https://www.youtube-nocookie.com/embed/${movie.trailerKey}?autoplay=1&rel=0&modestbranding=1&playsinline=1`}
                  title={`${movie.title} trailer`}
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen"
                  allowFullScreen
                />
              ) : (
                <div className="flex h-full items-center justify-center text-white/60">No trailer available.</div>
              )}
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2 px-4 py-3 sm:px-6 lg:px-0">
          <span className="mr-1 text-xs font-semibold tracking-wider text-white/40 uppercase">Source</span>
          {servers.map(({ id, label, sub, icon: Icon, disabled }) => (
            <button
              key={id}
              type="button"
              disabled={disabled}
              onClick={() => setServer(id)}
              className={cn(
                "flex items-center gap-2 rounded-lg border px-3 py-1.5 text-left text-xs transition disabled:cursor-not-allowed disabled:opacity-40 sm:text-sm",
                server === id
                  ? "border-brand bg-brand/15 text-white"
                  : "border-white/10 bg-card text-white/70 hover:border-white/30 hover:text-white",
              )}
            >
              <Icon className={cn("h-4 w-4", server === id && "text-brand-light")} />
              <span>
                <span className="font-semibold">{label}</span>
                <span className="text-white/50"> · {sub}</span>
              </span>
            </button>
          ))}
          {server === "hls" && start !== null && start > 5 && (
            <button
              type="button"
              onClick={() => {
                setStart(0);
                setRestartKey((k) => k + 1);
              }}
              className="ml-auto flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs text-white/60 hover:bg-white/5 hover:text-white sm:text-sm"
            >
              <RotateCcw className="h-3.5 w-3.5" /> Resumed at {formatTime(start)} · Start over
            </button>
          )}
        </div>
      </div>
    </section>
  );
}
