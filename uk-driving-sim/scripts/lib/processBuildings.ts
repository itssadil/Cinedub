import type { BuildingData, RoofType, Vec2, WallMaterial } from '../../src/types/map';
import type { OsmNode, OsmWay } from './osmTypes';
import { round2 } from './projection';

/** Deterministic 0..1 hash so re-runs produce the same town. */
export function hash01(n: number): number {
  let x = (n ^ 0x9e3779b9) >>> 0;
  x = Math.imul(x ^ (x >>> 16), 0x85ebca6b) >>> 0;
  x = Math.imul(x ^ (x >>> 13), 0xc2b2ae35) >>> 0;
  return ((x ^ (x >>> 16)) >>> 0) / 4294967296;
}

/** Shoelace sum Σ(x_i z_{i+1} − x_{i+1} z_i)/2; negative means CCW in map view (north up). */
export function signedArea(pts: Vec2[]): number {
  let s = 0;
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % pts.length];
    s += a[0] * b[1] - b[0] * a[1];
  }
  return s / 2;
}

function simplify(pts: Vec2[]): Vec2[] {
  let out = pts;
  for (let pass = 0; pass < 2; pass++) {
    const next: Vec2[] = [];
    for (let i = 0; i < out.length; i++) {
      const a = out[(i - 1 + out.length) % out.length];
      const b = out[i];
      const c = out[(i + 1) % out.length];
      const abx = b[0] - a[0], abz = b[1] - a[1], bcx = c[0] - b[0], bcz = c[1] - b[1];
      const lab = Math.hypot(abx, abz), lbc = Math.hypot(bcx, bcz);
      if (lab < 0.4) continue;
      const cross = (abx * bcz - abz * bcx) / (lab * lbc || 1);
      if (Math.abs(cross) < 0.06 && abx * bcx + abz * bcz > 0) continue; // ~collinear
      next.push(b);
    }
    out = next;
  }
  return out;
}

function parseMeters(raw?: string): number | undefined {
  if (!raw) return undefined;
  const v = parseFloat(raw);
  return Number.isFinite(v) && v > 0 ? v : undefined;
}

const TALL_TYPES: Record<string, number> = {
  apartments: 5, commercial: 4, office: 5, retail: 2, hotel: 6, university: 5, church: 4, warehouse: 2,
  industrial: 2, house: 2, terrace: 3, semidetached_house: 2, detached: 2, garage: 1, shed: 1,
};

export function buildBuildings(ways: OsmWay[], nodes: Map<number, OsmNode>, project: (lat: number, lon: number) => Vec2, limit: number): BuildingData[] {
  const out: BuildingData[] = [];
  for (const way of ways) {
    const tags = way.tags ?? {};
    if (!tags.building || tags.building === 'roof' || tags.layer?.startsWith('-')) continue;
    if (way.nodes.length < 4 || way.nodes[0] !== way.nodes[way.nodes.length - 1]) continue;
    let pts: Vec2[] = [];
    for (const id of way.nodes.slice(0, -1)) {
      const nd = nodes.get(id);
      if (nd) pts.push(project(nd.lat, nd.lon));
    }
    pts = simplify(pts);
    if (pts.length < 3) continue;
    const area = signedArea(pts);
    if (Math.abs(area) < 12) continue;
    if (area > 0) pts.reverse(); // normalise to CCW (map view)
    const cx = pts.reduce((s, p) => s + p[0], 0) / pts.length;
    const cz = pts.reduce((s, p) => s + p[1], 0) / pts.length;
    if (Math.abs(cx) > limit || Math.abs(cz) > limit) continue;

    const h = hash01(way.id);
    const typeLevels = TALL_TYPES[tags.building] ?? 2 + Math.floor(h * 3);
    const levels = Math.max(1, parseInt(tags['building:levels'] ?? '', 10) || typeLevels);
    const height = parseMeters(tags.height) ?? levels * 3.1 + 0.6;

    const shape = tags['roof:shape'];
    let roof: RoofType;
    if (shape === 'gabled' || shape === 'hipped' || shape === 'flat') roof = shape;
    else if (Math.abs(area) < 260 && levels <= 4) roof = h < 0.55 ? 'gabled' : 'hipped';
    else roof = h < 0.25 ? 'hipped' : 'flat';

    const mat = tags['building:material'] ?? tags['building:facade:material'];
    let wall: WallMaterial;
    if (mat === 'brick') wall = 'brick';
    else if (mat === 'stone' || mat === 'sandstone' || mat === 'limestone') wall = 'stone';
    else if (mat === 'plaster' || mat === 'concrete' || mat === 'render') wall = 'render';
    else { const r = hash01(way.id * 7 + 3); wall = r < 0.55 ? 'brick' : r < 0.85 ? 'render' : 'stone'; }

    out.push({ id: way.id, footprint: pts.map(([x, z]) => [round2(x), round2(z)] as Vec2), height: round2(height), levels, roof, wall });
  }
  return out;
}
