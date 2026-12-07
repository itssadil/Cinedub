import type { DubLang, SubLang } from "@/types/movie";

export const DUB_LANGUAGES: { code: DubLang; name: string; native: string }[] = [
  { code: "en", name: "English", native: "English" },
  { code: "hi", name: "Hindi", native: "हिन्दी" },
  { code: "es", name: "Spanish", native: "Español" },
  { code: "bn", name: "Bengali", native: "বাংলা" },
  { code: "ja", name: "Japanese", native: "日本語" },
];

export const SUB_LANGUAGES: { code: SubLang; name: string; native: string }[] = [
  { code: "en", name: "English", native: "English" },
  { code: "es", name: "Spanish", native: "Español" },
  { code: "hi", name: "Hindi", native: "हिन्दी" },
  { code: "bn", name: "Bengali", native: "বাংলা" },
  { code: "ar", name: "Arabic", native: "العربية" },
];

/** Original-language filter options for search (ISO 639-1, as used by TMDB). */
export const ORIGINAL_LANGUAGES: { code: string; name: string }[] = [
  { code: "en", name: "English" },
  { code: "hi", name: "Hindi" },
  { code: "es", name: "Spanish" },
  { code: "bn", name: "Bengali" },
  { code: "ja", name: "Japanese" },
  { code: "ko", name: "Korean" },
  { code: "fr", name: "French" },
  { code: "ta", name: "Tamil" },
  { code: "te", name: "Telugu" },
];

const NAMES: Record<string, string> = {
  en: "English", hi: "Hindi", es: "Spanish", bn: "Bengali", ja: "Japanese", ar: "Arabic",
  ko: "Korean", fr: "French", de: "German", it: "Italian", zh: "Chinese", ta: "Tamil",
  te: "Telugu", ml: "Malayalam", pt: "Portuguese", ru: "Russian", cn: "Cantonese",
};

export function languageName(code: string): string {
  return NAMES[code] ?? code.toUpperCase();
}

const ALL_DUBS: DubLang[] = ["en", "hi", "es", "bn", "ja"];
const ALL_SUBS: SubLang[] = ["en", "es", "hi", "bn", "ar"];

function hash(n: number): number {
  let x = n | 0;
  x = Math.imul(x ^ (x >>> 16), 0x45d9f3b);
  x = Math.imul(x ^ (x >>> 16), 0x45d9f3b);
  return (x ^ (x >>> 16)) >>> 0;
}

/**
 * TMDB has no dubbing metadata, so availability is derived deterministically
 * from the movie id. Every title gets the original track (English in this demo)
 * plus 2–4 dubs, and 2–5 subtitle languages.
 */
export function deriveAvailability(id: number): { dubs: DubLang[]; subtitles: SubLang[] } {
  const h = hash(id);
  const dubs = ALL_DUBS.filter((l, i) => l === "en" || i <= 2 || ((h >> i) & 1) === 1);
  const subtitles = ALL_SUBS.filter((l, i) => l === "en" || ((h >> (i + 5)) & 1) === 1 || i === 1);
  return { dubs, subtitles };
}
