import HeroBanner from "@/components/HeroBanner";
import MovieRow from "@/components/MovieRow";
import ContinueWatchingRow from "@/components/ContinueWatchingRow";
import DemoBanner from "@/components/DemoBanner";
import { getHomeData } from "@/lib/tmdb";

export const revalidate = 3600;

export default async function HomePage() {
  const { hero, rows, live } = await getHomeData();
  const [first, ...rest] = rows;

  return (
    <div>
      <HeroBanner movie={hero} />
      <div className="relative z-10 -mt-10 space-y-8 sm:-mt-16 sm:space-y-10">
        {!live && <DemoBanner />}
        <ContinueWatchingRow />
        {first && <MovieRow row={first} />}
        {rest.map((row) => (
          <MovieRow key={row.id} row={row} />
        ))}
      </div>
    </div>
  );
}
