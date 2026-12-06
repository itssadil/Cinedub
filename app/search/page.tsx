import type { Metadata } from "next";
import { Suspense } from "react";
import SearchClient from "@/components/SearchClient";

export const metadata: Metadata = { title: "Search" };

export default function SearchPage() {
  return (
    <div className="mx-auto max-w-[1600px] px-4 pt-20 sm:px-6 sm:pt-24 lg:px-10">
      <h1 className="mb-5 text-3xl font-black tracking-tight sm:text-4xl">Search</h1>
      <Suspense fallback={<div className="skeleton h-14 rounded-2xl" />}>
        <SearchClient />
      </Suspense>
    </div>
  );
}
