"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Bookmark, Compass, House, Search } from "lucide-react";
import { cn } from "@/lib/utils";
import { useWatchlist } from "@/lib/storage";

const TABS = [
  { href: "/", label: "Home", icon: House },
  { href: "/browse", label: "Browse", icon: Compass },
  { href: "/search", label: "Search", icon: Search },
  { href: "/watchlist", label: "My List", icon: Bookmark },
];

export default function MobileNav() {
  const pathname = usePathname();
  const { list } = useWatchlist();

  return (
    <nav className="glass pb-safe fixed inset-x-0 bottom-0 z-50 border-x-0 border-b-0 md:hidden" aria-label="Primary">
      <ul className="grid grid-cols-4">
        {TABS.map(({ href, label, icon: Icon }) => {
          const active = href === "/" ? pathname === "/" : pathname.startsWith(href);
          return (
            <li key={href}>
              <Link
                href={href}
                className={cn(
                  "relative flex flex-col items-center gap-0.5 py-2.5 text-[11px] font-medium transition",
                  active ? "text-white" : "text-white/50",
                )}
              >
                {active && <span className="absolute top-0 h-0.5 w-8 rounded-full bg-brand" />}
                <span className="relative">
                  <Icon className={cn("h-5 w-5", active && "fill-white/10")} />
                  {href === "/watchlist" && list.length > 0 && (
                    <span className="absolute -top-1.5 -right-2.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-brand px-1 text-[9px] font-bold text-white">
                      {list.length}
                    </span>
                  )}
                </span>
                {label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
