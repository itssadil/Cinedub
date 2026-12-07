"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type Hls from "hls.js";
import type { ErrorData, MediaPlaylist } from "hls.js";
import {
  AudioLines,
  Check,
  ChevronLeft,
  ChevronRight,
  Gauge,
  Languages,
  LoaderCircle,
  Maximize,
  Minimize,
  Pause,
  PictureInPicture2,
  Play,
  RotateCcw,
  RotateCw,
  Settings,
  Subtitles,
  Type,
  Volume1,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import type { AudioTrackOption, SubtitleSize, SubtitleStyle, SubtitleTrackOption } from "@/types/player";
import { readPrefs, writePrefs } from "@/lib/storage";
import { cn, formatTime } from "@/lib/utils";

/* -------------------------------------------------------------------------- */
/*                                   Types                                    */
/* -------------------------------------------------------------------------- */

export interface VideoPlayerProps {
  /** HLS (.m3u8) or progressive (.mp4) source. */
  src: string;
  /** Used automatically if `src` fails to load. */
  fallbackSrc?: string;
  poster?: string | null;
  title?: string;
  audioTracks: AudioTrackOption[];
  subtitleTracks: SubtitleTrackOption[];
  startTime?: number;
  autoPlay?: boolean;
  onProgress?: (time: number, duration: number) => void;
  className?: string;
}

/** How the currently selected audio is being delivered. */
type AudioEngine = "stream" | "hls" | "native" | "synced";

type Panel = null | "main" | "audio" | "subs" | "style" | "speed";

/** Minimal typing for HTMLMediaElement.audioTracks (Safari / flagged Chromium). */
interface NativeAudioTrack {
  enabled: boolean;
  language: string;
  label: string;
}
interface NativeAudioTrackList {
  length: number;
  [index: number]: NativeAudioTrack;
  addEventListener?: (type: string, cb: () => void) => void;
  removeEventListener?: (type: string, cb: () => void) => void;
}

const SPEEDS = [0.5, 0.75, 1, 1.25, 1.5, 1.75, 2];
const SUB_SIZES: Record<SubtitleSize, string> = {
  small: "text-sm sm:text-base md:text-lg",
  medium: "text-base sm:text-xl md:text-2xl",
  large: "text-lg sm:text-2xl md:text-4xl",
};
const SUB_COLORS = [
  { value: "#ffffff", name: "White" },
  { value: "#facc15", name: "Yellow" },
  { value: "#22d3ee", name: "Cyan" },
  { value: "#4ade80", name: "Green" },
];
const DRIFT_TOLERANCE = 0.25;

const langMatches = (trackLang: string | undefined, lang: string) =>
  !!trackLang && trackLang.toLowerCase().split("-")[0] === lang;

/* -------------------------------------------------------------------------- */
/*                                  Component                                 */
/* -------------------------------------------------------------------------- */

export default function VideoPlayer({
  src,
  fallbackSrc,
  poster,
  title,
  audioTracks,
  subtitleTracks,
  startTime = 0,
  autoPlay = false,
  onProgress,
  className,
}: VideoPlayerProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const dubRef = useRef<HTMLAudioElement>(null);
  const hlsRef = useRef<Hls | null>(null);
  const progressRef = useRef<HTMLDivElement>(null);
  const hideTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastTap = useRef<{ time: number; x: number } | null>(null);
  const onProgressRef = useRef(onProgress);
  useEffect(() => {
    onProgressRef.current = onProgress;
  }, [onProgress]);

  // Source handling
  const [activeSrc, setActiveSrc] = useState(src);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Playback state
  const [playing, setPlaying] = useState(false);
  const [started, setStarted] = useState(false);
  const [waiting, setWaiting] = useState(false);
  const [current, setCurrent] = useState(0);
  const [duration, setDuration] = useState(0);
  const [buffered, setBuffered] = useState(0);
  const [rate, setRate] = useState(1);
  const [volume, setVolume] = useState(1);
  const [muted, setMuted] = useState(false);
  const [fullscreen, setFullscreen] = useState(false);
  const [pipSupported, setPipSupported] = useState(false);
  const [controlsVisible, setControlsVisible] = useState(true);
  const [panel, setPanel] = useState<Panel>(null);
  const [scrub, setScrub] = useState<{ active: boolean; hover: number | null }>({ active: false, hover: null });
  const [seekFlash, setSeekFlash] = useState<{ dir: "back" | "fwd"; key: number } | null>(null);

  // Audio / dubs
  const [audioId, setAudioId] = useState<string>("original");
  const [engine, setEngine] = useState<AudioEngine>("stream");
  const [embeddedLangs, setEmbeddedLangs] = useState<string[]>([]);

  // Subtitles
  const [subLang, setSubLang] = useState<string>("off");
  const [cueText, setCueText] = useState<string>("");
  const [subStyle, setSubStyle] = useState<SubtitleStyle>({ size: "medium", bgOpacity: 0.6, color: "#ffffff" });

  const activeAudio = useMemo(
    () => audioTracks.find((t) => t.id === audioId) ?? audioTracks[0],
    [audioTracks, audioId],
  );

  /* ------------------------------ prefs ------------------------------- */

  useEffect(() => {
    const p = readPrefs();
    setVolume(p.volume);
    setMuted(p.muted);
    setSubStyle({ size: p.subSize, bgOpacity: p.subBgOpacity, color: p.subColor });
    if (subtitleTracks.some((t) => t.lang === p.subLang)) setSubLang(p.subLang);
    const savedAudio = audioTracks.find((t) => t.lang === p.audioLang && t.kind === "dub");
    if (savedAudio) setAudioId(savedAudio.id);
    setPipSupported(typeof document !== "undefined" && "pictureInPictureEnabled" in document && document.pictureInPictureEnabled);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /* --------------------------- source loading -------------------------- */

  useEffect(() => setActiveSrc(src), [src]);

  const failOver = useCallback(
    (reason: string) => {
      if (fallbackSrc && activeSrc !== fallbackSrc) {
        setNotice("HLS stream unavailable — switched to MP4 backup");
        setActiveSrc(fallbackSrc);
      } else {
        setError(reason);
      }
    },
    [activeSrc, fallbackSrc],
  );

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    let cancelled = false;
    setError(null);
    setEmbeddedLangs([]);
    setWaiting(true);

    const isHls = /\.m3u8($|\?)/i.test(activeSrc);
    const resumeAt = video.currentTime > 1 ? video.currentTime : startTime;
    const wasPlaying = !video.paused || autoPlay;

    const onLoaded = () => {
      if (resumeAt > 0 && resumeAt < (video.duration || Infinity) - 3) video.currentTime = resumeAt;
      if (wasPlaying) video.play().catch(() => undefined);
    };
    video.addEventListener("loadedmetadata", onLoaded, { once: true });

    const nativeHls = video.canPlayType("application/vnd.apple.mpegurl") !== "";

    if (isHls) {
      import("hls.js").then(({ default: HlsCtor }) => {
        if (cancelled) return;
        if (HlsCtor.isSupported()) {
          const hls = new HlsCtor({
            enableWorker: true,
            // We render our own VTT subtitles, so ignore manifest subtitles/CC.
            enableWebVTT: false,
            enableIMSC1: false,
            enableCEA708Captions: false,
            capLevelToPlayerSize: true,
          });
          hlsRef.current = hls;
          let networkRetries = 0;
          hls.on(HlsCtor.Events.AUDIO_TRACKS_UPDATED, (_e, data: { audioTracks: MediaPlaylist[] }) => {
            setEmbeddedLangs(data.audioTracks.map((t) => (t.lang ?? "").toLowerCase()).filter(Boolean));
          });
          hls.on(HlsCtor.Events.ERROR, (_e, data: ErrorData) => {
            if (!data.fatal) return;
            if (data.type === HlsCtor.ErrorTypes.NETWORK_ERROR && networkRetries < 1 && video.currentTime > 0) {
              networkRetries += 1;
              hls.startLoad();
            } else if (data.type === HlsCtor.ErrorTypes.MEDIA_ERROR) {
              hls.recoverMediaError();
            } else {
              hls.destroy();
              hlsRef.current = null;
              failOver("This stream could not be loaded.");
            }
          });
          hls.loadSource(activeSrc);
          hls.attachMedia(video);
        } else if (nativeHls) {
          video.src = activeSrc; // iOS Safari
        } else {
          failOver("HLS is not supported in this browser.");
        }
      });
    } else {
      video.src = activeSrc;
    }

    return () => {
      cancelled = true;
      video.removeEventListener("loadedmetadata", onLoaded);
      hlsRef.current?.destroy();
      hlsRef.current = null;
    };
    // Only the active source should trigger a reload.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeSrc]);

  /* --------------------------- media events --------------------------- */

  useEffect(() => {
    const v = videoRef.current;
    if (!v) return;
    let lastReport = 0;
    const update = () => {
      setCurrent(v.currentTime);
      if (v.buffered.length) {
        let end = 0;
        for (let i = 0; i < v.buffered.length; i++) {
          if (v.buffered.start(i) <= v.currentTime + 0.5) end = Math.max(end, v.buffered.end(i));
        }
        setBuffered(end);
      }
      const now = Date.now();
      if (onProgressRef.current && now - lastReport > 4000 && v.duration) {
        lastReport = now;
        onProgressRef.current(v.currentTime, v.duration);
      }
    };
    const handlers: Record<string, () => void> = {
      play: () => {
        setPlaying(true);
        setStarted(true);
      },
      pause: () => {
        setPlaying(false);
        if (onProgressRef.current && v.duration) onProgressRef.current(v.currentTime, v.duration);
      },
      timeupdate: update,
      progress: update,
      durationchange: () => setDuration(Number.isFinite(v.duration) ? v.duration : 0),
      loadedmetadata: () => setDuration(Number.isFinite(v.duration) ? v.duration : 0),
      waiting: () => setWaiting(true),
      stalled: () => setWaiting(true),
      canplay: () => setWaiting(false),
      playing: () => setWaiting(false),
      ratechange: () => setRate(v.playbackRate),
      ended: () => setPlaying(false),
      error: () => {
        if (!hlsRef.current) failOver("This video could not be played.");
      },
    };
    for (const [ev, fn] of Object.entries(handlers)) v.addEventListener(ev, fn);
    return () => {
      for (const [ev, fn] of Object.entries(handlers)) v.removeEventListener(ev, fn);
    };
  }, [failOver]);

  useEffect(() => {
    if (!notice) return;
    const t = setTimeout(() => setNotice(null), 4000);
    return () => clearTimeout(t);
  }, [notice]);

  /* ------------------------ audio / dub switching ------------------------ */

  /**
   * Selection order for a dubbed track:
   *  1. hls.js alternate audio rendition with a matching language
   *  2. native HTMLMediaElement.audioTracks (Safari native HLS)
   *  3. synchronized secondary <audio> element (works everywhere)
   *  4. otherwise keep the stream's own audio
   */
  const applyAudio = useCallback(() => {
    const video = videoRef.current;
    if (!video || !activeAudio) return;
    const hls = hlsRef.current;
    const native = (video as HTMLVideoElement & { audioTracks?: NativeAudioTrackList }).audioTracks;
    const wantLang = activeAudio.kind === "original" ? null : activeAudio.lang;

    let next: AudioEngine = "stream";

    if (hls && hls.audioTracks.length > 1) {
      const idx = wantLang
        ? hls.audioTracks.findIndex((t) => langMatches(t.lang, wantLang))
        : Math.max(0, hls.audioTracks.findIndex((t) => t.default));
      if (idx >= 0) {
        if (hls.audioTrack !== idx) hls.audioTrack = idx;
        next = wantLang ? "hls" : "stream";
      }
    } else if (native && native.length > 1) {
      let idx = -1;
      for (let i = 0; i < native.length; i++) {
        if (wantLang ? langMatches(native[i].language, wantLang) : i === 0) {
          idx = i;
          break;
        }
      }
      if (idx >= 0) {
        for (let i = 0; i < native.length; i++) native[i].enabled = i === idx;
        next = wantLang ? "native" : "stream";
      }
    }

    if (wantLang && next === "stream" && activeAudio.url) next = "synced";
    setEngine(next);
  }, [activeAudio]);

  // Re-apply whenever the selection or the available embedded tracks change.
  useEffect(() => {
    applyAudio();
  }, [applyAudio, embeddedLangs]);

  // Native audioTracks become available after metadata on Safari.
  useEffect(() => {
    const v = videoRef.current;
    if (!v) return;
    const native = (v as HTMLVideoElement & { audioTracks?: NativeAudioTrackList }).audioTracks;
    v.addEventListener("loadedmetadata", applyAudio);
    native?.addEventListener?.("addtrack", applyAudio);
    return () => {
      v.removeEventListener("loadedmetadata", applyAudio);
      native?.removeEventListener?.("addtrack", applyAudio);
    };
  }, [applyAudio]);

  // Route volume to whichever element is audible.
  useEffect(() => {
    const v = videoRef.current;
    const a = dubRef.current;
    if (!v) return;
    if (engine === "synced") {
      v.muted = true;
      if (a) {
        a.volume = volume;
        a.muted = muted;
      }
    } else {
      v.muted = muted;
      v.volume = volume;
      if (a) a.muted = true;
    }
  }, [engine, volume, muted]);

  // Keep the secondary <audio> track locked to the video timeline.
  useEffect(() => {
    const v = videoRef.current;
    const a = dubRef.current;
    if (!v || !a) return;
    if (engine !== "synced" || !activeAudio?.url) {
      a.pause();
      return;
    }
    if (!a.src.endsWith(activeAudio.url)) {
      a.src = activeAudio.url;
      a.load();
    }

    const target = () => {
      const d = a.duration;
      // Demo beds are shorter than the film and loop; real dubs match its length.
      return Number.isFinite(d) && d > 0 ? v.currentTime % d : v.currentTime;
    };
    const sync = (force = false) => {
      if (a.readyState < 1) return;
      const t = target();
      if (force || Math.abs(a.currentTime - t) > DRIFT_TOLERANCE) a.currentTime = t;
      a.playbackRate = v.playbackRate;
      if (v.paused || v.seeking || v.readyState < 3) {
        if (!a.paused) a.pause();
      } else if (a.paused) {
        a.play().catch(() => undefined);
      }
    };
    const onForce = () => sync(true);
    const onSoft = () => sync(false);
    const onPause = () => a.pause();

    v.addEventListener("play", onForce);
    v.addEventListener("playing", onForce);
    v.addEventListener("seeked", onForce);
    v.addEventListener("pause", onPause);
    v.addEventListener("waiting", onPause);
    v.addEventListener("ratechange", onSoft);
    v.addEventListener("timeupdate", onSoft);
    a.addEventListener("loadedmetadata", onForce);
    sync(true);

    return () => {
      v.removeEventListener("play", onForce);
      v.removeEventListener("playing", onForce);
      v.removeEventListener("seeked", onForce);
      v.removeEventListener("pause", onPause);
      v.removeEventListener("waiting", onPause);
      v.removeEventListener("ratechange", onSoft);
      v.removeEventListener("timeupdate", onSoft);
      a.removeEventListener("loadedmetadata", onForce);
      a.pause();
    };
  }, [engine, activeAudio]);

  /** Start the dub element inside the user gesture so iOS/Android allow it to play later. */
  const unlockDubAudio = (url?: string) => {
    const a = dubRef.current;
    if (!a || !url) return;
    if (!a.src.endsWith(url)) a.src = url;
    a.play()
      .then(() => {
        if (videoRef.current?.paused) a.pause();
      })
      .catch(() => undefined);
  };

  const selectAudio = (opt: AudioTrackOption) => {
    if (opt.kind === "dub") unlockDubAudio(opt.url);
    setAudioId(opt.id);
    writePrefs({ audioLang: opt.kind === "original" ? "original" : opt.lang });
    setNotice(`Audio: ${opt.label}`);
    setPanel(null);
  };

  /* ------------------------------ subtitles ------------------------------ */

  const subKey = subtitleTracks.map((t) => t.lang).join(",");

  useEffect(() => {
    const v = videoRef.current;
    if (!v) return;
    const els = Array.from(v.querySelectorAll("track"));
    let activeTrack: TextTrack | null = null;
    for (const el of els) {
      const on = el.srclang === subLang;
      // "hidden" keeps cues flowing to JS so we can render a styled overlay.
      el.track.mode = on ? "hidden" : "disabled";
      if (on) activeTrack = el.track;
    }
    setCueText("");
    if (!activeTrack) return;
    const track = activeTrack;
    const onCue = () => {
      const cues = track.activeCues;
      if (!cues || cues.length === 0) return setCueText("");
      const parts: string[] = [];
      for (let i = 0; i < cues.length; i++) {
        const cue = cues[i] as VTTCue;
        parts.push((cue.text ?? "").replace(/<[^>]+>/g, ""));
      }
      setCueText(parts.join("\n"));
    };
    track.addEventListener("cuechange", onCue);
    onCue();
    return () => track.removeEventListener("cuechange", onCue);
  }, [subLang, subKey]);

  const selectSub = (lang: string) => {
    setSubLang(lang);
    writePrefs({ subLang: lang });
    setPanel(null);
  };

  const lastSub = useRef<string>(subtitleTracks[0]?.lang ?? "off");
  const toggleCC = () => {
    if (subLang === "off") selectSub(lastSub.current !== "off" ? lastSub.current : subtitleTracks[0]?.lang ?? "off");
    else {
      lastSub.current = subLang;
      selectSub("off");
    }
  };

  const updateSubStyle = (patch: Partial<SubtitleStyle>) => {
    setSubStyle((s) => ({ ...s, ...patch }));
    writePrefs({
      ...(patch.size && { subSize: patch.size }),
      ...(patch.bgOpacity !== undefined && { subBgOpacity: patch.bgOpacity }),
      ...(patch.color && { subColor: patch.color }),
    });
  };

  /* ------------------------------ controls ------------------------------ */

  const togglePlay = useCallback(() => {
    const v = videoRef.current;
    if (!v) return;
    if (v.paused || v.ended) {
      v.play().catch(() => undefined);
      if (engine === "synced") unlockDubAudio(activeAudio?.url);
    } else v.pause();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [engine, activeAudio]);

  const seekBy = useCallback((delta: number) => {
    const v = videoRef.current;
    if (!v) return;
    v.currentTime = Math.min(Math.max(0, v.currentTime + delta), v.duration || Infinity);
    setSeekFlash({ dir: delta < 0 ? "back" : "fwd", key: Date.now() });
  }, []);

  const changeVolume = useCallback((val: number) => {
    const vol = Math.min(1, Math.max(0, val));
    setVolume(vol);
    setMuted(vol === 0);
    writePrefs({ volume: vol, muted: vol === 0 });
  }, []);

  const toggleMute = useCallback(() => {
    setMuted((m) => {
      const next = !m;
      if (!next && volume === 0) setVolume(0.5);
      writePrefs({ muted: next });
      return next;
    });
  }, [volume]);

  const setSpeed = (s: number) => {
    if (videoRef.current) videoRef.current.playbackRate = s;
    setRate(s);
    setPanel(null);
  };

  const toggleFullscreen = useCallback(async () => {
    const el = containerRef.current;
    const v = videoRef.current as (HTMLVideoElement & { webkitEnterFullscreen?: () => void }) | null;
    if (!el || !v) return;
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
      } else if (el.requestFullscreen) {
        await el.requestFullscreen();
        // Best-effort landscape lock on phones.
        const orientation = screen.orientation as ScreenOrientation & { lock?: (o: string) => Promise<void> };
        orientation?.lock?.("landscape").catch(() => undefined);
      } else if (v.webkitEnterFullscreen) {
        v.webkitEnterFullscreen(); // iOS Safari
      }
    } catch {
      /* ignore */
    }
  }, []);

  useEffect(() => {
    const onFs = () => setFullscreen(!!document.fullscreenElement);
    document.addEventListener("fullscreenchange", onFs);
    return () => document.removeEventListener("fullscreenchange", onFs);
  }, []);

  const togglePip = async () => {
    const v = videoRef.current;
    if (!v) return;
    try {
      if (document.pictureInPictureElement) await document.exitPictureInPicture();
      else await v.requestPictureInPicture();
    } catch {
      setNotice("Picture-in-Picture is not available");
    }
  };

  /* --------------------------- auto-hide UI --------------------------- */

  const poke = useCallback(() => {
    setControlsVisible(true);
    if (hideTimer.current) clearTimeout(hideTimer.current);
    hideTimer.current = setTimeout(() => {
      if (videoRef.current && !videoRef.current.paused) setControlsVisible(false);
    }, 3000);
  }, []);

  useEffect(() => {
    if (!playing) setControlsVisible(true);
    else poke();
  }, [playing, poke]);

  const showUi = controlsVisible || !playing || panel !== null || scrub.active;

  /* ----------------------------- keyboard ----------------------------- */

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement).closest("input, textarea, select")) return;
      const k = e.key.toLowerCase();
      if (k === " " || k === "k") togglePlay();
      else if (k === "arrowleft" || k === "j") seekBy(-10);
      else if (k === "arrowright" || k === "l") seekBy(10);
      else if (k === "arrowup") changeVolume(volume + 0.1);
      else if (k === "arrowdown") changeVolume(volume - 0.1);
      else if (k === "m") toggleMute();
      else if (k === "f") toggleFullscreen();
      else if (k === "c") toggleCC();
      else if (k === "escape") setPanel(null);
      else return;
      e.preventDefault();
      poke();
    };
    el.addEventListener("keydown", onKey);
    return () => el.removeEventListener("keydown", onKey);
  });

  /* ---------------------------- progress bar ---------------------------- */

  const timeFromPointer = (clientX: number) => {
    const bar = progressRef.current;
    if (!bar || !duration) return 0;
    const rect = bar.getBoundingClientRect();
    return Math.min(1, Math.max(0, (clientX - rect.left) / rect.width)) * duration;
  };

  const onBarPointerDown = (e: React.PointerEvent) => {
    if (!duration) return;
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    const t = timeFromPointer(e.clientX);
    setScrub({ active: true, hover: t });
    setCurrent(t);
  };
  const onBarPointerMove = (e: React.PointerEvent) => {
    if (!duration) return;
    const t = timeFromPointer(e.clientX);
    setScrub((s) => ({ ...s, hover: t }));
    if (scrub.active) setCurrent(t);
  };
  const onBarPointerUp = (e: React.PointerEvent) => {
    if (!scrub.active) return;
    const t = timeFromPointer(e.clientX);
    if (videoRef.current) videoRef.current.currentTime = t;
    setScrub({ active: false, hover: null });
  };

  /* --------------------------- surface gestures --------------------------- */

  const onSurfaceClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (panel) return setPanel(null);
    const isTouch = window.matchMedia("(hover: none)").matches;
    const rect = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const now = Date.now();
    const prev = lastTap.current;
    // Double-tap on left / right third seeks ±10s.
    if (prev && now - prev.time < 300 && Math.abs(prev.x - x) < 80) {
      lastTap.current = null;
      if (x < rect.width / 3) return seekBy(-10);
      if (x > (rect.width * 2) / 3) return seekBy(10);
      return toggleFullscreen();
    }
    lastTap.current = { time: now, x };
    if (isTouch) {
      // First tap reveals controls; tapping again while visible toggles play.
      if (!controlsVisible) return poke();
      setTimeout(() => {
        if (lastTap.current?.time === now) {
          togglePlay();
          poke();
        }
      }, 260);
    } else {
      togglePlay();
    }
  };

  /* -------------------------------- render -------------------------------- */

  const progressPct = duration ? (current / duration) * 100 : 0;
  const bufferPct = duration ? Math.min(100, (buffered / duration) * 100) : 0;
  const VolumeIcon = muted || volume === 0 ? VolumeX : volume < 0.5 ? Volume1 : Volume2;
  const subLabel = subtitleTracks.find((t) => t.lang === subLang)?.label ?? "Off";
  const engineLabel: Record<AudioEngine, string> = {
    stream: "Stream audio",
    hls: "HLS audio track",
    native: "Native audio track",
    synced: "Synced dub track",
  };

  return (
    <div
      ref={containerRef}
      tabIndex={0}
      className={cn(
        "group/player relative w-full overflow-hidden bg-black outline-none select-none",
        fullscreen ? "h-full" : "aspect-video",
        !showUi && "cursor-none",
        className,
      )}
      onMouseMove={poke}
      onMouseLeave={() => playing && setControlsVisible(false)}
    >
      <video
        ref={videoRef}
        className="absolute inset-0 h-full w-full bg-black object-contain"
        poster={poster ?? undefined}
        playsInline
        preload="metadata"
        aria-label={title ? `${title} video` : "Video"}
      >
        {subtitleTracks.map((t) => (
          <track key={t.lang} kind="subtitles" src={t.src} srcLang={t.lang} label={t.label} />
        ))}
      </video>
      <audio ref={dubRef} preload="auto" loop className="hidden" />

      {/* Click / tap surface */}
      <div className="absolute inset-0 z-10" onClick={onSurfaceClick} aria-hidden />

      {/* Subtitles overlay */}
      {cueText && (
        <div
          className={cn(
            "pointer-events-none absolute inset-x-0 z-20 flex justify-center px-4 transition-[bottom] duration-200",
            showUi ? "bottom-24 sm:bottom-28" : "bottom-6 sm:bottom-10",
          )}
        >
          <p
            dir="auto"
            className={cn(
              "max-w-[90%] rounded-md px-3 py-1 text-center leading-snug font-semibold whitespace-pre-line",
              SUB_SIZES[subStyle.size],
            )}
            style={{
              color: subStyle.color,
              backgroundColor: `rgba(0,0,0,${subStyle.bgOpacity})`,
              textShadow: subStyle.bgOpacity < 0.3 ? "0 0 4px #000, 0 2px 3px #000" : undefined,
            }}
          >
            {cueText}
          </p>
        </div>
      )}

      {/* Center state: big play / spinner */}
      <div className="pointer-events-none absolute inset-0 z-[35] flex items-center justify-center">
        {waiting && started && !error ? (
          <LoaderCircle className="h-14 w-14 animate-spin text-white/90" />
        ) : !playing && !error ? (
          <button
            type="button"
            onClick={togglePlay}
            className="pointer-events-auto flex h-16 w-16 items-center justify-center rounded-full bg-brand/90 shadow-2xl shadow-brand/40 transition hover:scale-105 hover:bg-brand sm:h-20 sm:w-20"
            aria-label="Play"
          >
            <Play className="ml-1 h-8 w-8 fill-white text-white sm:h-10 sm:w-10" />
          </button>
        ) : null}
      </div>

      {/* Double-tap seek feedback */}
      {seekFlash && (
        <div
          key={seekFlash.key}
          className={cn(
            "pointer-events-none absolute top-1/2 z-20 flex -translate-y-1/2 animate-[fade-out_0.7s_ease-out_forwards] items-center gap-1 rounded-full bg-black/60 px-4 py-2 text-sm font-semibold text-white",
            seekFlash.dir === "back" ? "left-[12%]" : "right-[12%]",
          )}
        >
          {seekFlash.dir === "back" ? <RotateCcw className="h-4 w-4" /> : <RotateCw className="h-4 w-4" />}
          10s
        </div>
      )}

      {/* Toast */}
      {notice && (
        <div className="pointer-events-none absolute top-3 left-1/2 z-40 -translate-x-1/2 rounded-full border border-white/10 bg-black/70 px-4 py-1.5 text-xs font-medium text-white backdrop-blur-md sm:text-sm">
          {notice}
        </div>
      )}

      {/* Error state */}
      {error && (
        <div className="absolute inset-0 z-30 flex flex-col items-center justify-center gap-3 bg-black/80 p-6 text-center">
          <p className="text-sm text-white/80 sm:text-base">{error}</p>
          <button
            type="button"
            onClick={() => {
              setError(null);
              setActiveSrc(src + (src.includes("?") ? "&" : "?") + "r=" + Date.now());
            }}
            className="rounded-full bg-white px-5 py-2 text-sm font-semibold text-black hover:bg-white/90"
          >
            Retry
          </button>
        </div>
      )}

      {/* Top bar */}
      <div
        className={cn(
          "pointer-events-none absolute inset-x-0 top-0 z-20 flex items-start justify-between bg-gradient-to-b from-black/80 to-transparent p-3 transition-opacity duration-300 sm:p-4",
          showUi ? "opacity-100" : "opacity-0",
        )}
      >
        <div className="min-w-0">
          {title && <p className="truncate text-sm font-semibold text-white sm:text-base">{title}</p>}
          <p className="mt-0.5 flex items-center gap-1.5 text-[11px] text-white/60 sm:text-xs">
            <AudioLines className="h-3 w-3" />
            {activeAudio?.label}
            {subLang !== "off" && (
              <>
                <span className="text-white/30">•</span>
                <Subtitles className="h-3 w-3" /> {subLabel}
              </>
            )}
          </p>
        </div>
      </div>

      {/* Bottom controls */}
      <div
        className={cn(
          "pointer-events-none absolute inset-x-0 bottom-0 z-30 bg-gradient-to-t from-black/90 via-black/50 to-transparent px-3 pt-10 pb-2 transition-opacity duration-300 sm:px-5 sm:pb-3",
          showUi ? "opacity-100 [&>*]:pointer-events-auto" : "opacity-0",
        )}
      >
        {/* Progress */}
        <div
          ref={progressRef}
          role="slider"
          aria-label="Seek"
          aria-valuemin={0}
          aria-valuemax={Math.round(duration)}
          aria-valuenow={Math.round(current)}
          tabIndex={-1}
          className="group/bar relative flex h-5 cursor-pointer touch-none items-center"
          onPointerDown={onBarPointerDown}
          onPointerMove={onBarPointerMove}
          onPointerUp={onBarPointerUp}
          onPointerLeave={() => !scrub.active && setScrub({ active: false, hover: null })}
        >
          <div className="relative h-1 w-full overflow-hidden rounded-full bg-white/20 transition-[height] group-hover/bar:h-1.5">
            <div className="absolute inset-y-0 left-0 bg-white/35" style={{ width: `${bufferPct}%` }} />
            <div className="absolute inset-y-0 left-0 bg-brand" style={{ width: `${progressPct}%` }} />
          </div>
          <div
            className={cn(
              "absolute h-3.5 w-3.5 -translate-x-1/2 rounded-full bg-brand shadow ring-2 ring-white/80 transition-transform",
              scrub.active ? "scale-125" : "scale-0 group-hover/bar:scale-100 max-sm:scale-100",
            )}
            style={{ left: `${progressPct}%` }}
          />
          {scrub.hover !== null && duration > 0 && (
            <div
              className="pointer-events-none absolute -top-8 -translate-x-1/2 rounded bg-black/80 px-2 py-0.5 text-xs font-medium text-white tabular-nums"
              style={{ left: `${(scrub.hover / duration) * 100}%` }}
            >
              {formatTime(scrub.hover)}
            </div>
          )}
        </div>

        {/* Buttons */}
        <div className="mt-1 flex items-center gap-0.5 sm:gap-1.5">
          <CtrlButton label={playing ? "Pause" : "Play"} onClick={togglePlay}>
            {playing ? <Pause className="h-5 w-5 fill-current sm:h-6 sm:w-6" /> : <Play className="h-5 w-5 fill-current sm:h-6 sm:w-6" />}
          </CtrlButton>
          <CtrlButton label="Rewind 10 seconds" onClick={() => seekBy(-10)}>
            <RotateCcw className="h-5 w-5" />
          </CtrlButton>
          <CtrlButton label="Forward 10 seconds" onClick={() => seekBy(10)}>
            <RotateCw className="h-5 w-5" />
          </CtrlButton>

          <div className="group/vol flex items-center">
            <CtrlButton label={muted ? "Unmute" : "Mute"} onClick={toggleMute}>
              <VolumeIcon className="h-5 w-5" />
            </CtrlButton>
            <input
              type="range"
              min={0}
              max={1}
              step={0.02}
              value={muted ? 0 : volume}
              onChange={(e) => changeVolume(Number(e.target.value))}
              aria-label="Volume"
              className="range-slim hidden w-0 opacity-0 transition-all duration-200 group-hover/vol:w-20 group-hover/vol:opacity-100 focus:w-20 focus:opacity-100 sm:block"
            />
          </div>

          <span className="ml-1 text-xs whitespace-nowrap text-white/85 tabular-nums sm:text-sm">
            {formatTime(current)} <span className="text-white/40">/</span> {formatTime(duration)}
          </span>

          <div className="ml-auto flex items-center gap-0.5 sm:gap-1.5">
            <CtrlButton
              label="Audio & dubbing"
              onClick={() => setPanel((p) => (p === "audio" ? null : "audio"))}
              active={activeAudio?.kind === "dub"}
            >
              <Languages className="h-5 w-5" />
            </CtrlButton>
            <CtrlButton label="Subtitles (c)" onClick={toggleCC} active={subLang !== "off"}>
              <Subtitles className="h-5 w-5" />
            </CtrlButton>
            <CtrlButton label="Settings" onClick={() => setPanel((p) => (p ? null : "main"))} active={panel !== null}>
              <Settings className={cn("h-5 w-5 transition-transform duration-300", panel && "rotate-45")} />
            </CtrlButton>
            {pipSupported && (
              <CtrlButton label="Picture in picture" onClick={togglePip} className="hidden sm:flex">
                <PictureInPicture2 className="h-5 w-5" />
              </CtrlButton>
            )}
            <CtrlButton label={fullscreen ? "Exit fullscreen (f)" : "Fullscreen (f)"} onClick={toggleFullscreen}>
              {fullscreen ? <Minimize className="h-5 w-5" /> : <Maximize className="h-5 w-5" />}
            </CtrlButton>
          </div>
        </div>
      </div>

      {/* Settings panel: popover on desktop, bottom sheet on mobile */}
      {panel && (
        <div
          className="absolute inset-x-2 bottom-2 z-40 max-h-[calc(100%-1rem)] overflow-y-auto overscroll-contain rounded-xl border border-white/10 bg-[#141418]/95 text-sm text-white shadow-2xl backdrop-blur-xl sm:inset-x-auto sm:right-4 sm:bottom-16 sm:w-80 sm:max-h-[75%]"
          onClick={(e) => e.stopPropagation()}
        >
          {panel === "main" && (
            <div className="p-1.5">
              <PanelHeader title="Settings" onClose={() => setPanel(null)} />
              <MenuRow icon={<Languages className="h-4 w-4" />} label="Audio" value={activeAudio?.label} onClick={() => setPanel("audio")} />
              <MenuRow icon={<Subtitles className="h-4 w-4" />} label="Subtitles" value={subLabel} onClick={() => setPanel("subs")} />
              <MenuRow icon={<Type className="h-4 w-4" />} label="Subtitle style" value={cap(subStyle.size)} onClick={() => setPanel("style")} />
              <MenuRow icon={<Gauge className="h-4 w-4" />} label="Speed" value={rate === 1 ? "Normal" : `${rate}x`} onClick={() => setPanel("speed")} />
              {pipSupported && (
                <MenuRow icon={<PictureInPicture2 className="h-4 w-4" />} label="Picture-in-Picture" onClick={togglePip} className="sm:hidden" />
              )}
            </div>
          )}

          {panel === "audio" && (
            <div className="p-1.5">
              <PanelHeader title="Audio / Dubbed language" onBack={() => setPanel("main")} onClose={() => setPanel(null)} />
              {audioTracks.map((t) => (
                <OptionRow key={t.id} selected={t.id === activeAudio?.id} onClick={() => selectAudio(t)}>
                  <span className="flex-1">{t.label}</span>
                  {t.kind === "dub" && embeddedLangs.some((l) => langMatches(l, t.lang)) && (
                    <span className="rounded bg-emerald-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-300">IN STREAM</span>
                  )}
                </OptionRow>
              ))}
              <p className="flex items-center gap-1.5 px-3 pt-2 pb-1 text-[11px] text-white/45">
                <AudioLines className="h-3 w-3" /> Playing via: {engineLabel[engine]}
              </p>
            </div>
          )}

          {panel === "subs" && (
            <div className="p-1.5">
              <PanelHeader title="Subtitles / CC" onBack={() => setPanel("main")} onClose={() => setPanel(null)} />
              <OptionRow selected={subLang === "off"} onClick={() => selectSub("off")}>
                Off
              </OptionRow>
              {subtitleTracks.map((t) => (
                <OptionRow key={t.lang} selected={subLang === t.lang} onClick={() => selectSub(t.lang)}>
                  {t.label}
                </OptionRow>
              ))}
              <button
                type="button"
                onClick={() => setPanel("style")}
                className="mt-1 w-full rounded-lg px-3 py-2 text-left text-xs text-white/60 hover:bg-white/5 hover:text-white"
              >
                Customize appearance →
              </button>
            </div>
          )}

          {panel === "style" && (
            <div className="p-1.5">
              <PanelHeader title="Subtitle style" onBack={() => setPanel("main")} onClose={() => setPanel(null)} />
              <div className="space-y-4 px-3 pt-1 pb-3">
                <div>
                  <p className="mb-2 text-xs text-white/50">Font size</p>
                  <div className="grid grid-cols-3 gap-1.5">
                    {(["small", "medium", "large"] as SubtitleSize[]).map((s) => (
                      <button
                        key={s}
                        type="button"
                        onClick={() => updateSubStyle({ size: s })}
                        className={cn(
                          "rounded-lg border py-1.5 text-xs font-medium transition",
                          subStyle.size === s ? "border-brand bg-brand/15 text-white" : "border-white/10 text-white/70 hover:border-white/30",
                        )}
                      >
                        {cap(s)}
                      </button>
                    ))}
                  </div>
                </div>
                <div>
                  <p className="mb-2 flex justify-between text-xs text-white/50">
                    Background opacity <span className="tabular-nums">{Math.round(subStyle.bgOpacity * 100)}%</span>
                  </p>
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.05}
                    value={subStyle.bgOpacity}
                    onChange={(e) => updateSubStyle({ bgOpacity: Number(e.target.value) })}
                    className="range-slim w-full"
                    aria-label="Subtitle background opacity"
                  />
                </div>
                <div>
                  <p className="mb-2 text-xs text-white/50">Text color</p>
                  <div className="flex gap-2">
                    {SUB_COLORS.map((c) => (
                      <button
                        key={c.value}
                        type="button"
                        title={c.name}
                        aria-label={c.name}
                        onClick={() => updateSubStyle({ color: c.value })}
                        className={cn(
                          "h-8 w-8 rounded-full border-2 transition",
                          subStyle.color === c.value ? "scale-110 border-white" : "border-transparent opacity-80 hover:opacity-100",
                        )}
                        style={{ backgroundColor: c.value }}
                      />
                    ))}
                  </div>
                </div>
                <div className="rounded-lg bg-gradient-to-br from-slate-600 to-slate-900 p-3 text-center">
                  <span
                    className={cn("rounded px-2 py-0.5 font-semibold", SUB_SIZES[subStyle.size])}
                    style={{ color: subStyle.color, backgroundColor: `rgba(0,0,0,${subStyle.bgOpacity})` }}
                  >
                    Preview text
                  </span>
                </div>
              </div>
            </div>
          )}

          {panel === "speed" && (
            <div className="p-1.5">
              <PanelHeader title="Playback speed" onBack={() => setPanel("main")} onClose={() => setPanel(null)} />
              {SPEEDS.map((s) => (
                <OptionRow key={s} selected={rate === s} onClick={() => setSpeed(s)}>
                  {s === 1 ? "Normal" : `${s}x`}
                </OptionRow>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*                               Small UI pieces                              */
/* -------------------------------------------------------------------------- */

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

function CtrlButton({
  label,
  onClick,
  children,
  active,
  className,
}: {
  label: string;
  onClick: () => void;
  children: React.ReactNode;
  active?: boolean;
  className?: string;
}) {
  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        onClick();
      }}
      aria-label={label}
      title={label}
      className={cn(
        "flex h-10 w-10 items-center justify-center rounded-full text-white/90 transition hover:bg-white/10 hover:text-white active:scale-95 sm:h-10 sm:w-10",
        active && "text-brand-light",
        className,
      )}
    >
      {children}
    </button>
  );
}

function PanelHeader({ title, onBack, onClose }: { title: string; onBack?: () => void; onClose: () => void }) {
  return (
    <div className="mb-1 flex items-center gap-1 border-b border-white/10 px-1.5 pb-1.5">
      {onBack && (
        <button type="button" onClick={onBack} className="rounded-full p-1.5 hover:bg-white/10" aria-label="Back">
          <ChevronLeft className="h-4 w-4" />
        </button>
      )}
      <p className={cn("flex-1 py-1.5 font-semibold", !onBack && "pl-1.5")}>{title}</p>
      <button type="button" onClick={onClose} className="rounded-full p-1.5 hover:bg-white/10" aria-label="Close">
        <X className="h-4 w-4" />
      </button>
    </div>
  );
}

function MenuRow({
  icon,
  label,
  value,
  onClick,
  className,
}: {
  icon: React.ReactNode;
  label: string;
  value?: string;
  onClick: () => void;
  className?: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn("flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left hover:bg-white/5", className)}
    >
      <span className="text-white/60">{icon}</span>
      <span className="flex-1">{label}</span>
      {value && <span className="max-w-[45%] truncate text-xs text-white/50">{value}</span>}
      <ChevronRight className="h-4 w-4 text-white/40" />
    </button>
  );
}

function OptionRow({ selected, onClick, children }: { selected: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left hover:bg-white/5",
        selected && "bg-white/5",
      )}
    >
      <Check className={cn("h-4 w-4 shrink-0", selected ? "text-brand-light" : "text-transparent")} />
      {children}
    </button>
  );
}
