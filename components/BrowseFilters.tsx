"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useState, useTransition } from "react";
import { ChevronDown, LoaderCircle, SlidersHorizontal, X } from "lucide-react";
import { GENRES } from "@/lib/genres";
import { DUB_LANGUAGES, SUB_LANGUAGES } from "@/lib/languages";
import { cn } from "@/lib/utils";

const THIS_YEAR = new Date().getFullYear();
const YEARS = Array.from({ length: 50 }, (_, i) => THIS_YEAR - i);

export default function BrowseFilters() {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [pending, startTransition] = useTransition();
  const [open, setOpen] = useState(false);

  const get = (k: string) => params.get(k) ?? "";
  const update = (key: string, value: string) => {
    const next = new URLSearchParams(params.toString());
    if (value) next.set(key, value);
    else next.delete(key);
    next.delete("page");
    startTransition(() => router.push(`${pathname}?${next.toString()}`, { scroll: false }));
  };
  const clearAll = () => startTransition(() => router.push(pathname, { scroll: false }));
  const activeCount = ["genre", "year", "dub", "sub"].filter((k) => params.get(k)).length;

  const selects = (
    <>
      <FilterSelect label="Genre" value={get("genre")} onChange={(v) => update("genre", v)}>
        <option value="">All genres</option>
        {GENRES.map((g) => (
          <option key={g.id} value={g.id}>
            {g.name}
          </option>
        ))}
      </FilterSelect>
      <FilterSelect label="Release year" value={get("year")} onChange={(v) => update("year", v)}>
        <option value="">Any year</option>
        {YEARS.map((y) => (
          <option key={y} value={y}>
            {y}
          </option>
        ))}
      </FilterSelect>
      <FilterSelect label="Dubbed audio" value={get("dub")} onChange={(v) => update("dub", v)}>
        <option value="">Any audio</option>
        {DUB_LANGUAGES.filter((l) => l.code !== "en").map((l) => (
          <option key={l.code} value={l.code}>
            {l.name} dubbed
          </option>
        ))}
      </FilterSelect>
      <FilterSelect label="Subtitles" value={get("sub")} onChange={(v) => update("sub", v)}>
        <option value="">Any subtitles</option>
        {SUB_LANGUAGES.map((l) => (
          <option key={l.code} value={l.code}>
            {l.name} subtitles
          </option>
        ))}
      </FilterSelect>
    </>
  );

  return (
    <div className="space-y-3">
      {/* Quick genre chips */}
      <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 sm:-mx-6 sm:px-6 lg:-mx-10 lg:px-10">
        {[{ id: 0, name: "All" }, ...GENRES].map((g) => {
          const active = g.id === 0 ? !get("genre") : get("genre") === String(g.id);
          return (
            <button
              key={g.id}
              type="button"
              onClick={() => update("genre", g.id ? String(g.id) : "")}
              className={cn(
                "shrink-0 rounded-full px-3.5 py-1.5 text-sm font-medium transition",
                active ? "bg-white text-black" : "bg-white/5 text-white/70 ring-1 ring-white/10 hover:bg-white/10 hover:text-white",
              )}
            >
              {g.name}
            </button>
          );
        })}
      </div>

      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => setOpen((o) => !o)}
          className="flex items-center gap-2 rounded-lg border border-white/10 bg-card px-3 py-2 text-sm font-medium md:hidden"
          aria-expanded={open}
        >
          <SlidersHorizontal className="h-4 w-4" /> Filters
          {activeCount > 0 && (
            <span className="rounded-full bg-brand px-1.5 text-[10px] font-bold">{activeCount}</span>
          )}
        </button>
        <div className="hidden flex-1 grid-cols-4 gap-3 md:grid">{selects}</div>
        {pending && <LoaderCircle className="h-4 w-4 animate-spin text-white/50" />}
        {activeCount > 0 && (
          <button
            type="button"
            onClick={clearAll}
            className="ml-auto flex shrink-0 items-center gap-1 rounded-lg px-2 py-2 text-sm text-white/60 hover:text-white md:ml-0"
          >
            <X className="h-4 w-4" /> Clear
          </button>
        )}
      </div>

      {/* Mobile drawer */}
      {open && (
        <div className="fixed inset-0 z-[60] md:hidden" role="dialog" aria-modal="true" aria-label="Filters">
          <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={() => setOpen(false)} />
          <div className="pb-safe absolute inset-x-0 bottom-0 animate-fade-in rounded-t-2xl border-t border-white/10 bg-card p-4">
            <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-white/20" />
            <div className="mb-4 flex items-center justify-between">
              <p className="text-lg font-bold">Filters</p>
              <button type="button" onClick={() => setOpen(false)} className="rounded-full p-2 hover:bg-white/10" aria-label="Close">
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="grid gap-3">{selects}</div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="mt-5 mb-2 h-11 w-full rounded-full bg-brand font-semibold"
            >
              Show results
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function FilterSelect({
  label,
  value,
  onChange,
  children,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  children: React.ReactNode;
}) {
  return (
    <label className="block">
      <span className="mb-1 block text-[11px] font-semibold tracking-wider text-white/45 uppercase">{label}</span>
      <span className="relative block">
        <select
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className={cn(
            "h-10 w-full appearance-none rounded-lg border bg-card pr-9 pl-3 text-sm focus:border-white/40 focus:outline-none",
            value ? "border-brand/60 text-white" : "border-white/10 text-white/75",
          )}
        >
          {children}
        </select>
        <ChevronDown className="pointer-events-none absolute top-1/2 right-3 h-4 w-4 -translate-y-1/2 text-white/50" />
      </span>
    </label>
  );
}
