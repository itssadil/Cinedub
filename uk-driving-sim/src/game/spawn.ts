import type { RoadNetwork } from '../world/roadNetwork';

/** Pose on the LEFT lane of the nearest road, facing along it (nearest to `hx,hz` if given). */
export function poseOnRoad(net: RoadNetwork, x: number, z: number, hx = 0, hz = -1): { x: number; z: number; yaw: number } | null {
  const hit = net.nearest(x, z, 400, (r) => !r.roundabout);
  if (!hit) return null;
  const r = hit.road;
  let dx = hit.tx, dz = hit.tz;
  if (!r.oneway && dx * hx + dz * hz < 0) { dx = -dx; dz = -dz; }
  const lane = r.oneway ? (r.lanes > 1 ? r.width / 4 : 0) : Math.min(r.width / 4, 1.8);
  // Left of travel = (dz, -dx).
  return { x: hit.px + dz * lane, z: hit.pz - dx * lane, yaw: Math.atan2(-dx, -dz) };
}

const MAIN = new Set(['primary', 'secondary', 'tertiary', 'residential', 'unclassified', 'trunk']);

/** Initial spawn: mid-block on a two-way road near the map centre (away from junctions). */
export function initialSpawn(net: RoadNetwork): { x: number; z: number; yaw: number } {
  let best: { x: number; z: number } | null = null;
  let bestD = Infinity;
  for (const r of net.roads) {
    if (r.oneway || r.roundabout || !MAIN.has(r.highway) || r.width < 5) continue;
    for (let i = 0; i < r.points.length - 1; i++) {
      if (net.isJunction(r.nodes[i]) || net.isJunction(r.nodes[i + 1])) continue;
      const [a, b] = [r.points[i], r.points[i + 1]];
      if (Math.hypot(b[0] - a[0], b[1] - a[1]) < 8) continue;
      const x = (a[0] + b[0]) / 2, z = (a[1] + b[1]) / 2;
      const d = Math.hypot(x, z) - (r.name ? 40 : 0) - (r.highway === 'residential' ? 0 : 30);
      if (d < bestD) { bestD = d; best = { x, z }; }
    }
  }
  return (best && poseOnRoad(net, best.x, best.z)) ?? { x: 0, z: 0, yaw: 0 };
}
