import { NextResponse, type NextRequest } from "next/server";
import { searchMovies } from "@/lib/tmdb";

export async function GET(req: NextRequest) {
  const sp = req.nextUrl.searchParams;
  const query = (sp.get("q") ?? "").slice(0, 100);
  const genre = Number(sp.get("genre")) || undefined;
  const language = sp.get("lang") || undefined;
  const results = await searchMovies({ query, genre, language });
  return NextResponse.json({ results });
}
