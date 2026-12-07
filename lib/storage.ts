"use client";

import { useSyncExternalStore } from "react";
import type { Movie } from "@/types/movie";

/** Minimal movie snapshot stored client-side. */
export type SavedMovie = Pick<
  Movie,
  "id" | "title" | "posterUrl" | "backdropUrl" | "year" | "rating" | "dubs" | "subtitles" | "genreIds"
>;

export interface ProgressEntry {
  movie: SavedMovie;
  time: number;
  duration: number;
  updatedAt: number;
}

export function toSaved(m: Movie): SavedMovie {
  return {
    id: m.id,
    title: m.title,
    posterUrl: m.posterUrl,
    backdropUrl: m.backdropUrl,
    year: m.year,
    rating: m.rating,
    dubs: m.dubs,
    subtitles: m.subtitles,
    genreIds: m.genreIds,
  };
}

/** A tiny localStorage-backed store compatible with useSyncExternalStore. */
function createLocalStore<T>(key: string, initial: T) {
  const listeners = new Set<() => void>();
  let cachedRaw: string | null | undefined;
  let cachedValue: T = initial;

  function get(): T {
    if (typeof window === "undefined") return initial;
    let raw: string | null = null;
    try {
      raw = window.localStorage.getItem(key);
    } catch {
      return cachedValue;
    }
    if (raw !== cachedRaw) {
      cachedRaw = raw;
      try {
        cachedValue = raw ? (JSON.parse(raw) as T) : initial;
      } catch {
        cachedValue = initial;
      }
    }
    return cachedValue;
  }

  function set(updater: (prev: T) => T) {
    const next = updater(get());
    try {
      window.localStorage.setItem(key, JSON.stringify(next));
    } catch {
      /* storage full or disabled: keep in memory */
      cachedRaw = undefined;
      cachedValue = next;
    }
    listeners.forEach((l) => l());
  }

  function subscribe(listener: () => void) {
    listeners.add(listener);
    const onStorage = (e: StorageEvent) => {
      if (e.key === key) listener();
    };
    window.addEventListener("storage", onStorage);
    return () => {
      listeners.delete(listener);
      window.removeEventListener("storage", onStorage);
    };
  }

  function useStore(): T {
    return useSyncExternalStore(subscribe, get, () => initial);
  }

  return { get, set, subscribe, useStore };
}

const EMPTY_LIST: SavedMovie[] = [];
const EMPTY_PROGRESS: Record<string, ProgressEntry> = {};

const watchlistStore = createLocalStore<SavedMovie[]>("cinedub:watchlist", EMPTY_LIST);
const progressStore = createLocalStore<Record<string, ProgressEntry>>("cinedub:progress", EMPTY_PROGRESS);

/* ------------------------------ watchlist ------------------------------ */

export function useWatchlist() {
  const list = watchlistStore.useStore();
  return {
    list,
    has: (id: number) => list.some((m) => m.id === id),
    toggle: (movie: SavedMovie) =>
      watchlistStore.set((prev) =>
        prev.some((m) => m.id === movie.id) ? prev.filter((m) => m.id !== movie.id) : [movie, ...prev],
      ),
    remove: (id: number) => watchlistStore.set((prev) => prev.filter((m) => m.id !== id)),
    clear: () => watchlistStore.set(() => []),
  };
}

/* ------------------------------ progress ------------------------------- */

export function saveProgress(movie: SavedMovie, time: number, duration: number) {
  if (!duration || !Number.isFinite(duration)) return;
  progressStore.set((prev) => {
    const next = { ...prev };
    // Treat >95% as finished and drop it from "Continue Watching".
    if (time / duration > 0.95) delete next[movie.id];
    else if (time > 5) next[movie.id] = { movie, time, duration, updatedAt: Date.now() };
    return next;
  });
}

export function getProgress(id: number): ProgressEntry | undefined {
  return progressStore.get()[id];
}

export function useProgress() {
  const map = progressStore.useStore();
  const entries = Object.values(map).sort((a, b) => b.updatedAt - a.updatedAt);
  return {
    entries,
    get: (id: number) => map[id] as ProgressEntry | undefined,
    remove: (id: number) =>
      progressStore.set((prev) => {
        const next = { ...prev };
        delete next[id];
        return next;
      }),
    clear: () => progressStore.set(() => ({})),
  };
}

/* --------------------------- player prefs ------------------------------ */

export interface PlayerPrefs {
  volume: number;
  muted: boolean;
  audioLang: string;
  subLang: string;
  subSize: "small" | "medium" | "large";
  subBgOpacity: number;
  subColor: string;
}

export const DEFAULT_PREFS: PlayerPrefs = {
  volume: 1,
  muted: false,
  audioLang: "original",
  subLang: "off",
  subSize: "medium",
  subBgOpacity: 0.6,
  subColor: "#ffffff",
};

const prefsStore = createLocalStore<PlayerPrefs>("cinedub:player", DEFAULT_PREFS);

export function readPrefs(): PlayerPrefs {
  return { ...DEFAULT_PREFS, ...prefsStore.get() };
}

export function writePrefs(patch: Partial<PlayerPrefs>) {
  prefsStore.set((prev) => ({ ...DEFAULT_PREFS, ...prev, ...patch }));
}
