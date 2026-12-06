import type { DubLang, SubLang } from "./movie";

export interface AudioTrackOption {
  id: string;
  lang: DubLang;
  label: string;
  /** "original" plays the stream's own audio; "dub" tries HLS/native tracks, then the synced fallback url. */
  kind: "original" | "dub";
  /** Synchronized secondary <audio> source used when the stream has no matching embedded track. */
  url?: string;
}

export interface SubtitleTrackOption {
  lang: SubLang;
  label: string;
  src: string;
}

export interface StreamSource {
  id: string;
  name: string;
  hls: string;
  mp4: string;
}

export type SubtitleSize = "small" | "medium" | "large";

export interface SubtitleStyle {
  size: SubtitleSize;
  bgOpacity: number;
  color: string;
}
