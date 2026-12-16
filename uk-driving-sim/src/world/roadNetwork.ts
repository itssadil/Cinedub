import type { RoadData, RoadsFile, Vec2 } from '../types/map';

export interface RoadHit {
  road: RoadData;
  seg: number;
  /** Closest point on the centreline. */
  px: number;
  pz: number;
  /** Unit tangent in the road's node order. */
  tx: number;
  tz: number;
  dist: number;
  /** Signed lateral offset: + = right of the road's node-order direction. */
  offset: number;
}

const CELL = 25;

/** Spatial index over road centreline segments for nearest-road queries. */
export class RoadNetwork {
  readonly roads: RoadData[];
  readonly byId = new Map<number, RoadData>();
  /** Node id → number of road segment ends meeting there (>=3 is a junction). */
  readonly nodeDegree = new Map<number, number>();
  readonly nodePos = new Map<number, Vec2>();
  private grid = new Map<string, [RoadData, number][]>();

  constructor(file: RoadsFile) {
    this.roads = file.roads;
    for (const r of this.roads) {
      this.byId.set(r.id, r);
      r.nodes.forEach((id, i) => {
        const ends = (i > 0 ? 1 : 0) + (i < r.nodes.length - 1 ? 1 : 0);
        this.nodeDegree.set(id, (this.nodeDegree.get(id) ?? 0) + ends);
        this.nodePos.set(id, r.points[i]);
      });
      for (let i = 0; i < r.points.length - 1; i++) this.insert(r, i);
    }
  }

  isJunction(nodeId: number): boolean {
    return (this.nodeDegree.get(nodeId) ?? 0) >= 3;
  }

  private insert(r: RoadData, i: number): void {
    const [ax, az] = r.points[i];
    const [bx, bz] = r.points[i + 1];
    const pad = r.width / 2;
    const x0 = Math.floor((Math.min(ax, bx) - pad) / CELL), x1 = Math.floor((Math.max(ax, bx) + pad) / CELL);
    const z0 = Math.floor((Math.min(az, bz) - pad) / CELL), z1 = Math.floor((Math.max(az, bz) + pad) / CELL);
    for (let x = x0; x <= x1; x++) {
      for (let z = z0; z <= z1; z++) {
        const k = `${x},${z}`;
        const list = this.grid.get(k) ?? [];
        list.push([r, i]);
        this.grid.set(k, list);
      }
    }
  }

  /** Nearest centreline segment within `radius` metres (searches grid rings). */
  nearest(x: number, z: number, radius = 60, prefer?: (r: RoadData) => boolean): RoadHit | null {
    const cx = Math.floor(x / CELL), cz = Math.floor(z / CELL);
    const rings = Math.ceil(radius / CELL);
    let best: RoadHit | null = null;
    let bestScore = Infinity;
    const seen = new Set<string>();
    for (let dx = -rings; dx <= rings; dx++) {
      for (let dz = -rings; dz <= rings; dz++) {
        const list = this.grid.get(`${cx + dx},${cz + dz}`);
        if (!list) continue;
        for (const [r, i] of list) {
          const key = `${r.id}:${i}`;
          if (seen.has(key)) continue;
          seen.add(key);
          const h = projectOnSegment(r, i, x, z);
          if (h.dist > radius) continue;
          // Distance relative to half-width so a wide road "wins" where it overlaps a narrow one.
          let score = h.dist - r.width / 2;
          if (prefer && !prefer(r)) score += 4;
          if (score < bestScore) { bestScore = score; best = h; }
        }
      }
    }
    return best;
  }

  /** Is (x,z) on any carriageway surface? */
  onRoad(x: number, z: number, margin = 0): RoadHit | null {
    const h = this.nearest(x, z, 20);
    return h && h.dist <= h.road.width / 2 + margin ? h : null;
  }
}

export function projectOnSegment(r: RoadData, i: number, x: number, z: number): RoadHit {
  const [ax, az] = r.points[i];
  const [bx, bz] = r.points[i + 1];
  const dx = bx - ax, dz = bz - az;
  const len2 = dx * dx + dz * dz || 1e-6;
  const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / len2));
  const px = ax + dx * t, pz = az + dz * t;
  const len = Math.sqrt(len2);
  const tx = dx / len, tz = dz / len;
  // Right of travel direction (tx,tz) with y up is (-tz, tx).
  const offset = (x - px) * -tz + (z - pz) * tx;
  return { road: r, seg: i, px, pz, tx, tz, dist: Math.hypot(x - px, z - pz), offset };
}
