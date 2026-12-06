export function cn(...classes: (string | false | null | undefined)[]): string {
  return classes.filter(Boolean).join(" ");
}

export function formatTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) seconds = 0;
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = Math.floor(seconds % 60);
  const mm = h > 0 ? String(m).padStart(2, "0") : String(m);
  return `${h > 0 ? `${h}:` : ""}${mm}:${String(s).padStart(2, "0")}`;
}

export function formatRuntime(minutes: number | null): string {
  if (!minutes) return "";
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return h > 0 ? `${h}h ${m}m` : `${m}m`;
}

/** Stable gradient for titles that have no artwork (mock mode). */
export function gradientFor(seed: number): string {
  const hues = [350, 20, 200, 260, 160, 290, 35, 220, 0, 185];
  const a = hues[Math.abs(seed) % hues.length];
  const b = (a + 40 + (Math.abs(seed) % 60)) % 360;
  return `linear-gradient(145deg, hsl(${a} 70% 32%) 0%, hsl(${b} 60% 14%) 60%, #0a0a0c 100%)`;
}
