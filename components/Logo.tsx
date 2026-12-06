import Link from "next/link";
import { Clapperboard } from "lucide-react";

export default function Logo({ className = "" }: { className?: string }) {
  return (
    <Link href="/" className={`flex items-center gap-1.5 font-black tracking-tight ${className}`} aria-label="CineDub home">
      <span className="flex h-7 w-7 items-center justify-center rounded-md bg-brand shadow-lg shadow-brand/30">
        <Clapperboard className="h-4 w-4 text-white" />
      </span>
      <span className="text-xl">
        Cine<span className="text-brand">Dub</span>
      </span>
    </Link>
  );
}
