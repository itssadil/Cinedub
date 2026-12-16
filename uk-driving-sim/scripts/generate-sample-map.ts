/**
 * Generates the bundled offline fallback dataset (public/map/sample-*.json).
 * It synthesises OSM-shaped elements laid out like Bristol's Old Market area
 * (a clockwise roundabout on Temple Way, a signalised crossroads, terraced streets)
 * and pushes them through the SAME processOsm() pipeline used for real Overpass data.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { OsmElement, OsmNode } from './lib/osmTypes';
import { processOsm } from './lib/processOsm';
import { hash01 } from './lib/processBuildings';

const LAT0 = 51.4545;
const LON0 = -2.5879;
const SIZE = 800;
const KX = 111_320 * Math.cos((LAT0 * Math.PI) / 180);
const KZ = 110_574;

const elements: OsmElement[] = [];
const nodeByKey = new Map<string, OsmNode>();
let nextId = 1;

function node(x: number, z: number, tags?: Record<string, string>): number {
  const key = `${x.toFixed(1)},${z.toFixed(1)}`;
  let n = nodeByKey.get(key);
  if (!n) {
    n = { type: 'node', id: nextId++, lat: LAT0 - z / KZ, lon: LON0 + x / KX };
    nodeByKey.set(key, n);
    elements.push(n);
  }
  if (tags) n.tags = { ...n.tags, ...tags };
  return n.id;
}

function way(ids: number[], tags: Record<string, string>): void {
  elements.push({ type: 'way', id: nextId++, nodes: ids, tags });
}

// ---- Roundabout (clockwise in map view, as in the UK) -------------------------------
const RB = { x: -150, z: 0, r: 28 };
const ring: number[] = [];
for (let k = 0; k < 24; k++) {
  const t = (k / 24) * Math.PI * 2;
  ring.push(node(RB.x + RB.r * Math.sin(t), RB.z - RB.r * Math.cos(t)));
}
way([...ring, ring[0]], { highway: 'primary', junction: 'roundabout', name: 'Old Market Roundabout', maxspeed: '30 mph', lanes: '2', width: '8.5' });

// ---- Straight streets, densified and sharing nodes at intersections ------------------
const X_LINES = [-380, -150, -50, 50, 150, 280, 380];
const Z_LINES = [-380, -200, 0, 200, 380];
const SIGNALS = new Set(['150.0,0.0', '-50.0,-200.0']);
const ZEBRAS = new Set(['230.0,0.0', '150.0,-110.0']);

function street(axis: 'x' | 'z', at: number, from: number, to: number, tags: Record<string, string>): void {
  const cuts = new Set<number>([from, to]);
  for (const c of axis === 'x' ? Z_LINES : X_LINES) if (c > Math.min(from, to) && c < Math.max(from, to)) cuts.add(c);
  for (const zk of ZEBRAS) {
    const [zx, zz] = zk.split(',').map(Number);
    if (axis === 'z' && zz === at && zx > Math.min(from, to) && zx < Math.max(from, to)) cuts.add(zx);
    if (axis === 'x' && zx === at && zz > Math.min(from, to) && zz < Math.max(from, to)) cuts.add(zz);
  }
  const fixed = [...cuts];
  for (let v = Math.min(from, to); v < Math.max(from, to); v += 22) {
    if (fixed.every((c) => Math.abs(c - v) > 7)) cuts.add(Math.round(v));
  }
  let vals = [...cuts].sort((a, b) => a - b);
  if (from > to) vals = vals.reverse();
  const ids = vals.map((v) => {
    const [x, z] = axis === 'x' ? [at, v] : [v, at];
    const key = `${x.toFixed(1)},${z.toFixed(1)}`;
    if (SIGNALS.has(key)) return node(x, z, { highway: 'traffic_signals' });
    if (ZEBRAS.has(key)) return node(x, z, { highway: 'crossing', crossing: 'zebra', crossing_ref: 'zebra' });
    return node(x, z);
  });
  way(ids, tags);
}

const P = { highway: 'primary', maxspeed: '30 mph', lanes: '2', width: '8' };
street('z', 0, RB.x + RB.r, 380, { ...P, name: 'Old Market Street' });
street('z', 0, RB.x - RB.r, -380, { ...P, name: 'West Street' });
street('x', -150, RB.z - RB.r, -380, { ...P, name: 'Temple Way', width: '9' });
street('x', -150, RB.z + RB.r, 380, { ...P, name: 'Temple Way', width: '9' });
street('x', 150, -380, 380, { highway: 'secondary', maxspeed: '30 mph', name: 'Midland Road', width: '7.4' });
street('x', -50, -380, 380, { highway: 'residential', maxspeed: '20 mph', name: 'Lawford Street' });
street('x', 50, 380, -380, { highway: 'residential', maxspeed: '20 mph', name: 'Unity Street', oneway: 'yes', width: '5' });
street('x', 280, -380, 380, { highway: 'residential', maxspeed: '20 mph', name: 'Waterloo Road' });
street('z', -200, -380, 380, { highway: 'tertiary', maxspeed: '20 mph', name: 'Kingsland Road' });
street('z', 200, -150, 380, { highway: 'residential', maxspeed: '20 mph', name: 'Trinity Street' });
street('z', 380, -380, 380, { highway: 'residential', maxspeed: '20 mph', name: 'Redcross Street' });
street('z', -380, -380, 380, { highway: 'residential', maxspeed: '20 mph', name: 'Wade Street' });

// ---- Terraced buildings fronting every block -------------------------------------------
function rect(x0: number, z0: number, x1: number, z1: number, tags: Record<string, string>): void {
  const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
  if (Math.hypot(cx - RB.x, cz - RB.z) < 62) return;
  // Counter-clockwise in map view: SW → SE → NE → NW (north = −z).
  const ids = [node(x0, z1), node(x1, z1), node(x1, z0), node(x0, z0)];
  way([...ids, ids[0]], tags);
}

let seed = 1;
function row(a0: number, a1: number, b0: number, b1: number, alongX: boolean, commercial: boolean): void {
  let a = a0;
  while (a1 - a > 5) {
    const h = hash01(seed++);
    const w = Math.min(a1 - a, commercial ? 10 + h * 10 : 6 + h * 4);
    const levels = String(commercial ? 3 + Math.floor(h * 3) : 2 + Math.floor(h * 2));
    const tags = { building: commercial ? 'commercial' : 'terrace', 'building:levels': levels };
    if (alongX) rect(a, b0, a + w - 0.2, b1, tags); else rect(b0, a, b1, a + w - 0.2, tags);
    a += w;
  }
}

const M = 8.5; // centreline → building line (half road + pavement)
const D = 11; // building depth
for (let i = 0; i < X_LINES.length - 1; i++) {
  for (let j = 0; j < Z_LINES.length - 1; j++) {
    const x0 = X_LINES[i] + M, x1 = X_LINES[i + 1] - M, z0 = Z_LINES[j] + M, z1 = Z_LINES[j + 1] - M;
    const com = Z_LINES[j] === 0 || Z_LINES[j + 1] === 0;
    if (x1 - x0 < 2 * D + 4 || z1 - z0 < 2 * D + 4) { rect(x0, z0, x1, z1, { building: 'commercial' }); continue; }
    row(x0, x1, z0, z0 + D, true, com && Z_LINES[j] === 0);
    row(x0, x1, z1 - D, z1, true, com && Z_LINES[j + 1] === 0);
    row(z0 + D + 1, z1 - D - 1, x0, x0 + D, false, false);
    row(z0 + D + 1, z1 - D - 1, x1 - D, x1, false, false);
  }
}

const { roads, buildings } = processOsm({ elements }, { lat: LAT0, lon: LON0, sizeMeters: SIZE, source: 'sample', name: 'Bristol – Old Market (offline sample)' });
const out = resolve(dirname(fileURLToPath(import.meta.url)), '../public/map');
mkdirSync(out, { recursive: true });
writeFileSync(resolve(out, 'sample-roads.json'), JSON.stringify(roads));
writeFileSync(resolve(out, 'sample-buildings.json'), JSON.stringify(buildings));
console.log(`✓ sample: ${roads.roads.length} roads, ${roads.signals.length} signals, ${roads.crossings.length} crossings, ${buildings.buildings.length} buildings`);
