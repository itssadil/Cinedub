import type { Metadata } from "next";
import WatchlistClient from "@/components/WatchlistClient";

export const metadata: Metadata = { title: "My List" };

export default function WatchlistPage() {
  return (
    <div className="mx-auto max-w-[1600px] px-4 pt-20 sm:px-6 sm:pt-24 lg:px-10">
      <h1 className="text-3xl font-black tracking-tight sm:text-4xl">My List</h1>
      <p className="mt-1 mb-8 text-sm text-white/55">Saved on this device.</p>
      <WatchlistClient />
    </div>
  );
}
