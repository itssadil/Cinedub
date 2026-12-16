import type { BuildingsFile, RoadsFile } from '../types/map';

async function getJson<T>(url: string): Promise<T> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${url}: HTTP ${res.status}`);
  return (await res.json()) as T;
}

/** Load the cached Bristol map (from `npm run map:fetch`), falling back to the bundled sample. */
export async function loadMap(): Promise<{ roads: RoadsFile; buildings: BuildingsFile }> {
  const base = import.meta.env.BASE_URL;
  for (const prefix of ['bristol', 'sample']) {
    try {
      const [roads, buildings] = await Promise.all([
        getJson<RoadsFile>(`${base}map/${prefix}-roads.json`),
        getJson<BuildingsFile>(`${base}map/${prefix}-buildings.json`),
      ]);
      if (roads.roads.length) return { roads, buildings };
    } catch (err) {
      console.warn(`Map "${prefix}" unavailable:`, err);
    }
  }
  throw new Error('No map data found in /map. Run "npm run map:fetch".');
}
