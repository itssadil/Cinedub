"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Search, X } from "lucide-react";
import Logo from "./Logo";
import { cn } from "@/lib/utils";

const LINKS = [
  { href: "/", label: "Home" },
  { href: "/browse", label: "Browse" },
  { href: "/search", label: "Search" },
  { href: "/watchlist", label: "My List" },
];

export default function Navbar() {
  const pathname = usePathname();
  const router = useRouter();
  const [scrolled, setScrolled] = useState(false);
  const [query, setQuery] = useState("");

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    router.push(`/search${query.trim() ? `?q=${encodeURIComponent(query.trim())}` : ""}`);
  };

  return (
    <header
      className={cn(
        "fixed inset-x-0 top-0 z-50 transition-all duration-300",
        scrolled ? "glass border-x-0 border-t-0 shadow-lg shadow-black/30" : "bg-gradient-to-b from-black/80 to-transparent",
      )}
    >
      <nav className="mx-auto flex h-14 max-w-[1600px] items-center gap-6 px-4 sm:h-16 sm:px-6 lg:px-10">
        <Logo />
        <ul className="hidden items-center gap-1 md:flex">
          {LINKS.map((l) => {
            const active = l.href === "/" ? pathname === "/" : pathname.startsWith(l.href);
            return (
              <li key={l.href}>
                <Link
                  href={l.href}
                  className={cn(
                    "rounded-full px-3 py-1.5 text-sm font-medium transition",
                    active ? "bg-white/10 text-white" : "text-white/65 hover:text-white",
                  )}
                >
                  {l.label}
                </Link>
              </li>
            );
          })}
        </ul>

        <form onSubmit={submit} className="ml-auto hidden items-center md:flex" role="search">
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-white/50" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Titles, genres…"
              aria-label="Search movies"
              className="h-9 w-56 rounded-full border border-white/10 bg-white/5 pr-8 pl-9 text-sm placeholder:text-white/40 focus:w-72 focus:border-white/25 focus:bg-black/40 focus:outline-none lg:w-64 transition-all"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery("")}
                className="absolute top-1/2 right-2 -translate-y-1/2 rounded-full p-1 text-white/50 hover:text-white"
                aria-label="Clear"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </form>

        <Link
          href="/search"
          className="ml-auto flex h-9 w-9 items-center justify-center rounded-full text-white/80 hover:bg-white/10 md:hidden"
          aria-label="Search"
        >
          <Search className="h-5 w-5" />
        </Link>
      </nav>
    </header>
  );
}
