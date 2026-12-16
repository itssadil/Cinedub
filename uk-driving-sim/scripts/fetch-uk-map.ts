/**
 * Offline map pipeline: fetch real UK OpenStreetMap data for an ~800 m square of Bristol
 * via the Overpass API and cache processed scene-space JSON in public/map/.
 * The game never calls Overpass at runtime. If Overpass is unreachable or rate-limited,
 * the bundled sample dataset is copied into place so the game still runs.
 *
 * Usage: npm run map:fetch [-- --lat 51.4545 --lon -2.5879 --size 800]
 */
import { copyFileSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { OsmResponse } from './lib/osmTypes';
import { processOsm } from './lib/processOsm';
import { bboxAround } from './lib/projection';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const OUT_DIR = resolve(ROOT, 'public/map');
const ENDPOINTS = [
  'https://overpass-api.de/api/interpreter',
  'https://overpass.kumi.systems/api/interpreter',
];

function arg(name: string, fallback: number): number {
  const i = process.argv.indexOf(`--${name}`);
  const v = i >= 0 ? parseFloat(process.argv[i + 1] ?? '') : NaN;
  return Number.isFinite(v) ? v : fallback;
}

const LAT = arg('lat', 51.4545);
const LON = arg('lon', -2.5879);
const SIZE = arg('size', 800);

function buildQuery(): string {
  // Fetch a margin around the square so roads crossing the edge keep their geometry.
  const b = bboxAround(LAT, LON, SIZE + 120);
  const bbox = `${b.south.toFixed(6)},${b.west.toFixed(6)},${b.north.toFixed(6)},${b.east.toFixed(6)}`;
  return `[out:json][timeout:90];
(
  way["highway"](${bbox});
  way["building"](${bbox});
  node["highway"~"^(traffic_signals|crossing)$"](${bbox});
);
(._;>;);
out body;`;
}

const ATTEMPTS = 5;

async function fetchOverpass(): Promise<OsmResponse> {
  const query = buildQuery();
  let lastErr: unknown;
  for (const url of ENDPOINTS) {
    for (let attempt = 1; attempt <= ATTEMPTS; attempt++) {
      try {
        console.log(`→ Overpass ${url} (attempt ${attempt}/${ATTEMPTS})`);
        const res = await fetch(url, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/x-www-form-urlencoded',
            Accept: 'application/json',
            'User-Agent': 'uk-driving-sim-map-pipeline/0.1',
          },
          body: `data=${encodeURIComponent(query)}`,
          signal: AbortSignal.timeout(120_000),
        });
        const text = await res.text();
        if (!res.ok) throw new Error(`HTTP ${res.status} ${res.statusText}`);
        if (!text.trimStart().startsWith('{')) {
          const msg = text.replace(/<[^>]*>/g, ' ').match(/Error:[^\n]*/)?.[0] ?? 'non-JSON response';
          throw new Error(msg.trim().slice(0, 160));
        }
        const json = JSON.parse(text) as OsmResponse;
        if (!Array.isArray(json.elements) || json.elements.length === 0) throw new Error('empty response');
        return json;
      } catch (err) {
        lastErr = err;
        const cause = (err as { cause?: { code?: string } }).cause?.code;
        console.warn(`  ✗ ${(err as Error).message}${cause ? ` (${cause})` : ''}`);
        if (attempt < ATTEMPTS) {
          const wait = 4000 * 2 ** (attempt - 1); // exponential backoff for busy servers (HTTP 429)
          await new Promise((r) => setTimeout(r, wait));
        }
      }
    }
  }
  throw lastErr instanceof Error ? lastErr : new Error(String(lastErr));
}

function useFallback(reason: string): void {
  console.warn(`\n⚠ Overpass unavailable (${reason}). Falling back to bundled sample dataset.`);
  for (const kind of ['roads', 'buildings'] as const) {
    const src = resolve(OUT_DIR, `sample-${kind}.json`);
    if (!existsSync(src)) {
      console.error(`Missing ${src}. Run "npm run map:sample" first.`);
      process.exit(1);
    }
    copyFileSync(src, resolve(OUT_DIR, `bristol-${kind}.json`));
  }
  console.log('✓ Copied sample-*.json → bristol-*.json');
}

async function main(): Promise<void> {
  mkdirSync(OUT_DIR, { recursive: true });
  console.log(`UK map pipeline: ${SIZE} m square around ${LAT}, ${LON} (Bristol)`);
  let osm: OsmResponse;
  try {
    osm = await fetchOverpass();
  } catch (err) {
    useFallback((err as Error).message);
    return;
  }
  const { roads, buildings } = processOsm(osm, { lat: LAT, lon: LON, sizeMeters: SIZE, source: 'overpass', name: 'Bristol – Old Market' });
  if (roads.roads.length < 5) {
    useFallback(`only ${roads.roads.length} drivable roads in response`);
    return;
  }
  writeFileSync(resolve(OUT_DIR, 'bristol-roads.json'), JSON.stringify(roads));
  writeFileSync(resolve(OUT_DIR, 'bristol-buildings.json'), JSON.stringify(buildings));
  const rb = roads.roads.filter((r) => r.roundabout).length;
  console.log(`✓ ${roads.roads.length} roads (${rb} roundabout ways), ${roads.signals.length} signals, ` +
    `${roads.crossings.length} crossings, ${buildings.buildings.length} buildings → public/map/`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
