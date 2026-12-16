import type { CrossingData, RoadData, SignalApproach, SignalData, Vec2 } from '../../src/types/map';
import type { OsmNode, OsmWay } from './osmTypes';
import { round2 } from './projection';

export const DRIVABLE = new Set([
  'motorway', 'trunk', 'primary', 'secondary', 'tertiary', 'unclassified', 'residential',
  'living_street', 'service', 'motorway_link', 'trunk_link', 'primary_link', 'secondary_link', 'tertiary_link',
]);

const DEFAULT_WIDTH: Record<string, number> = {
  trunk: 7.6, primary: 7.3, secondary: 7, tertiary: 6.5, unclassified: 6, residential: 5.6,
  living_street: 5, service: 4,
};
// Bristol is largely a 20 mph city; arterials are typically 30 mph.
const DEFAULT_MPH: Record<string, number> = {
  trunk: 30, primary: 30, secondary: 30, tertiary: 20, unclassified: 20, residential: 20,
  living_street: 20, service: 10,
};

export function parseMaxspeedMph(raw: string | undefined, highway: string): number {
  const fallback = DEFAULT_MPH[highway.replace('_link', '')] ?? 30;
  if (!raw) return fallback;
  if (raw === 'national') return 60;
  const n = parseFloat(raw);
  if (!Number.isFinite(n)) return fallback;
  if (raw.includes('mph')) return Math.round(n);
  return Math.round((n * 0.621371) / 5) * 5; // km/h → nearest 5 mph
}

function parseWidth(tags: Record<string, string>, highway: string, lanes: number, oneway: boolean): number {
  const w = parseFloat(tags.width ?? '');
  if (Number.isFinite(w) && w > 2 && w < 30) return w;
  const base = DEFAULT_WIDTH[highway.replace('_link', '')] ?? 6;
  if (tags.lanes) return Math.max(base * (oneway ? 0.6 : 1), lanes * 3.4);
  return oneway ? Math.max(4, base * 0.7) : base;
}

function isOneway(tags: Record<string, string>): boolean | 'reverse' {
  const o = tags.oneway;
  if (o === '-1') return 'reverse';
  if (o === 'yes' || o === '1' || o === 'true') return true;
  return tags.junction === 'roundabout' || tags.junction === 'circular' || tags.highway === 'motorway';
}

/** Build roads, clipping each way to |x|,|z| <= limit (splitting into runs). */
export function buildRoads(ways: OsmWay[], nodes: Map<number, OsmNode>, project: (lat: number, lon: number) => Vec2, limit: number): RoadData[] {
  const roads: RoadData[] = [];
  let nextId = 1;
  for (const way of ways) {
    const tags = way.tags ?? {};
    const highway = tags.highway;
    if (!highway || !DRIVABLE.has(highway)) continue;
    if (tags.area === 'yes' || tags.access === 'private' || tags.service === 'parking_aisle' || tags.service === 'driveway') continue;
    const ow = isOneway(tags);
    const ids = ow === 'reverse' ? [...way.nodes].reverse() : way.nodes;
    const oneway = ow !== false;
    const lanes = Math.max(1, parseInt(tags.lanes ?? '', 10) || (oneway ? 1 : 2));
    const base = {
      name: tags.name ?? tags.ref ?? '', highway, lanes, oneway,
      width: round2(parseWidth(tags, highway, lanes, oneway)),
      maxspeedMph: parseMaxspeedMph(tags.maxspeed, highway),
      roundabout: tags.junction === 'roundabout' || tags.junction === 'circular',
    };
    let run: { p: Vec2[]; n: number[] } = { p: [], n: [] };
    const flush = () => {
      if (run.p.length >= 2) roads.push({ id: nextId++, ...base, points: run.p, nodes: run.n });
      run = { p: [], n: [] };
    };
    for (const id of ids) {
      const nd = nodes.get(id);
      if (!nd) { flush(); continue; }
      const p = project(nd.lat, nd.lon);
      if (Math.abs(p[0]) > limit || Math.abs(p[1]) > limit) { flush(); continue; }
      const last = run.p[run.p.length - 1];
      if (last && Math.hypot(p[0] - last[0], p[1] - last[1]) < 0.05) continue;
      run.p.push(p);
      run.n.push(id);
    }
    flush();
  }
  return roads;
}

function unit(a: Vec2, b: Vec2): Vec2 {
  const dx = b[0] - a[0];
  const dz = b[1] - a[1];
  const l = Math.hypot(dx, dz) || 1;
  return [round2(dx / l * 100) / 100, round2(dz / l * 100) / 100];
}

/** Every (road, vertex index) occurrence of each OSM node. */
function indexNodes(roads: RoadData[]): Map<number, { road: RoadData; i: number }[]> {
  const m = new Map<number, { road: RoadData; i: number }[]>();
  for (const road of roads) {
    road.nodes.forEach((id, i) => {
      const list = m.get(id) ?? [];
      list.push({ road, i });
      m.set(id, list);
    });
  }
  return m;
}

export function buildSignals(signalNodes: OsmNode[], roads: RoadData[]): SignalData[] {
  const idx = indexNodes(roads);
  const out: SignalData[] = [];
  for (const sn of signalNodes) {
    const occ = idx.get(sn.id);
    if (!occ) continue;
    const dirTag = sn.tags?.['traffic_signals:direction'] ?? sn.tags?.direction;
    const approaches: SignalApproach[] = [];
    for (const { road, i } of occ) {
      const p = road.points;
      const fwd = i > 0 && dirTag !== 'backward';
      const back = !road.oneway && i < p.length - 1 && dirTag !== 'forward';
      if (fwd) approaches.push({ dir: unit(p[i - 1], p[i]), roadId: road.id, width: road.width, oneway: road.oneway });
      if (back) approaches.push({ dir: unit(p[i + 1], p[i]), roadId: road.id, width: road.width, oneway: road.oneway });
    }
    if (approaches.length) out.push({ id: sn.id, pos: occ[0].road.points[occ[0].i], approaches });
  }
  return out;
}

export function buildCrossings(crossingNodes: OsmNode[], roads: RoadData[]): CrossingData[] {
  const idx = indexNodes(roads);
  const out: CrossingData[] = [];
  for (const cn of crossingNodes) {
    const occ = idx.get(cn.id)?.[0];
    if (!occ) continue;
    const { road, i } = occ;
    const a = road.points[Math.max(0, i - 1)];
    const b = road.points[Math.min(road.points.length - 1, i + 1)];
    const t = cn.tags ?? {};
    const zebra = t.crossing === 'zebra' || t.crossing_ref === 'zebra' || t.crossing === 'uncontrolled' || t.crossing === 'marked';
    out.push({ id: cn.id, pos: road.points[i], dir: unit(a, b), width: road.width, zebra });
  }
  return out;
}
