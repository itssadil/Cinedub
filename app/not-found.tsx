import Link from "next/link";
import { Film } from "lucide-react";

export default function NotFound() {
  return (
    <div className="flex min-h-[70vh] flex-col items-center justify-center gap-4 px-4 text-center">
      <Film className="h-12 w-12 text-white/25" />
      <h1 className="text-3xl font-black">Lost in the reel</h1>
      <p className="max-w-sm text-white/55">We couldn&apos;t find that title. It may need a TMDB key, or it simply doesn&apos;t exist.</p>
      <Link href="/" className="rounded-full bg-white px-6 py-2.5 text-sm font-semibold text-black hover:bg-white/90">
        Back to Home
      </Link>
    </div>
  );
}
