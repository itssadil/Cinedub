import { cn } from "@/lib/utils";

export default function LanguageBadges({
  langs,
  className,
  max = 5,
}: {
  langs: string[];
  className?: string;
  max?: number;
}) {
  const shown = langs.slice(0, max);
  return (
    <div
      className={cn(
        "inline-flex items-center divide-x divide-white/20 overflow-hidden rounded border border-white/15 bg-black/60 text-[10px] font-bold tracking-wide text-white/90 backdrop-blur-sm",
        className,
      )}
      aria-label={`Audio: ${langs.join(", ")}`}
    >
      {shown.map((l) => (
        <span key={l} className="px-1.5 py-0.5 uppercase">
          {l}
        </span>
      ))}
      {langs.length > max && <span className="px-1.5 py-0.5">+{langs.length - max}</span>}
    </div>
  );
}
