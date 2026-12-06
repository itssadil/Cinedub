import type { DubLang, Movie, SubLang } from "@/types/movie";
import type { AudioTrackOption, StreamSource, SubtitleTrackOption } from "@/types/player";
import { DUB_LANGUAGES, languageName, SUB_LANGUAGES } from "./languages";

const GTV = "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample";

/**
 * Public test streams (Blender Foundation open movies / Shaka demo assets).
 * Each HLS stream has an MP4 backup that the player switches to automatically
 * if the HLS manifest can't be loaded.
 *
 * "angel-one" is a multi-language HLS stream: its alternate audio renditions
 * are switched natively through hls.js / Safari audioTracks. For languages a
 * stream doesn't carry, the player falls back to a synchronized <audio> track.
 */
export const STREAMS: StreamSource[] = [
  {
    id: "tears-of-steel",
    name: "Tears of Steel",
    hls: "https://demo.unified-streaming.com/k8s/features/stable/video/tears-of-steel/tears-of-steel.ism/.m3u8",
    mp4: `${GTV}/TearsOfSteel.mp4`,
  },
  {
    id: "angel-one",
    name: "Angel One (multi-audio)",
    hls: "https://storage.googleapis.com/shaka-demo-assets/angel-one-hls/hls.m3u8",
    mp4: `${GTV}/Sintel.mp4`,
  },
  {
    id: "sintel",
    name: "Sintel",
    hls: "https://bitdash-a.akamaihd.net/content/sintel/hls/playlist.m3u8",
    mp4: `${GTV}/Sintel.mp4`,
  },
  {
    id: "big-buck-bunny",
    name: "Big Buck Bunny",
    hls: "https://test-streams.mux.dev/x36xhzz/x36xhzz.m3u8",
    mp4: `${GTV}/BigBuckBunny.mp4`,
  },
];

const BY_TITLE: Record<string, string> = {
  "Tears of Steel": "tears-of-steel",
  Sintel: "sintel",
  "Big Buck Bunny": "big-buck-bunny",
};

export function streamFor(movie: Pick<Movie, "id" | "title">): StreamSource {
  const known = BY_TITLE[movie.title];
  if (known) return STREAMS.find((s) => s.id === known)!;
  return STREAMS[movie.id % STREAMS.length];
}

/**
 * Synchronized fallback audio for each dub language. Replace these with real
 * dubbed audio files (same length as the video) in production. The bundled
 * files are short, looping, synthesized demo beds so switching is audible.
 */
export const DUB_AUDIO_URLS: Partial<Record<DubLang, string>> = {
  hi: "/audio/dub-hi.mp3",
  es: "/audio/dub-es.mp3",
  bn: "/audio/dub-bn.mp3",
  ja: "/audio/dub-ja.mp3",
};

export function audioOptionsFor(movie: Pick<Movie, "dubs" | "originalLanguage">): AudioTrackOption[] {
  const original: AudioTrackOption = {
    id: "original",
    lang: "en",
    kind: "original",
    label: `Original (${languageName(movie.originalLanguage === "en" ? "en" : movie.originalLanguage)})`,
  };
  const dubs = DUB_LANGUAGES.filter((l) => l.code !== "en" && movie.dubs.includes(l.code)).map<AudioTrackOption>(
    (l) => ({
      id: `dub-${l.code}`,
      lang: l.code,
      kind: "dub",
      label: `${l.name} Dubbed`,
      url: DUB_AUDIO_URLS[l.code],
    }),
  );
  // Non-English originals still get an English dub option.
  if (movie.originalLanguage !== "en") {
    dubs.unshift({ id: "dub-en", lang: "en", kind: "dub", label: "English Dubbed" });
  }
  return [original, ...dubs];
}

export function subtitleOptionsFor(movie: Pick<Movie, "subtitles">): SubtitleTrackOption[] {
  return SUB_LANGUAGES.filter((l) => movie.subtitles.includes(l.code as SubLang)).map((l) => ({
    lang: l.code,
    label: l.name,
    src: `/subtitles/${l.code}.vtt`,
  }));
}
