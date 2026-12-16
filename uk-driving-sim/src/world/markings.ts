import type * as THREE from 'three';
import type { RoadData, RoadsFile, Vec2 } from '../types/map';
import { densify, isClosed, miterNormals, nearJunction, TriBuilder, type JunctionZone } from './geomUtils';
import type { RoadNetwork } from './roadNetwork';
import { stopLinesFor } from './signalLayout';

const Y = 0.012;
const YELLOW_TYPES = new Set(['trunk', 'primary', 'secondary', 'tertiary', 'primary_link', 'secondary_link']);

/** Walk a polyline emitting dashes of `dash` length every `period` metres. */
function dashes(tb: TriBuilder, pts: Vec2[], offset: number, dash: number, period: number, width: number, zones: JunctionZone[]): void {
  const nrm = miterNormals(pts, isClosed(pts));
  let carry = 0;
  for (let i = 0; i < pts.length - 1; i++) {
    const [ax, az] = pts[i], [bx, bz] = pts[i + 1];
    const len = Math.hypot(bx - ax, bz - az);
    if (len < 1e-3) continue;
    const dx = (bx - ax) / len, dz = (bz - az) / len;
    const [nx, nz] = nrm[i];
    for (let s = -carry; s < len; s += period) {
      const s0 = Math.max(0, s), s1 = Math.min(len, s + dash);
      if (s1 - s0 < 0.3) continue;
      const mid = (s0 + s1) / 2;
      const cx = ax + dx * mid + nx * offset, cz = az + dz * mid + nz * offset;
      if (nearJunction(zones, cx, cz, 1.5)) continue;
      tb.flatRect(cx, cz, dx, dz, s1 - s0, width, Y);
    }
    carry = (carry + len) % period;
  }
}

/** Continuous line (dash == period) at `offset` from the centreline. */
function solid(tb: TriBuilder, pts: Vec2[], offset: number, width: number, zones: JunctionZone[]): void {
  dashes(tb, pts, offset, 2.6, 2.5, width, zones);
}

/** Double dashed give-way line across a lane, centred at (cx,cz), perpendicular to travel (dx,dz). */
function giveWay(tb: TriBuilder, cx: number, cz: number, dx: number, dz: number, span: number): void {
  const rx = -dz, rz = dx;
  for (const back of [0, 0.5]) {
    for (let w = -span / 2 + 0.3; w < span / 2; w += 1.2) {
      tb.flatRect(cx - dx * back + rx * w, cz - dz * back + rz * w, rx, rz, 0.6, 0.22, Y);
    }
  }
}

function roundaboutEntries(tb: TriBuilder, net: RoadNetwork): void {
  const ringNodes = new Map<number, number>();
  for (const r of net.roads) if (r.roundabout) for (const n of r.nodes) ringNodes.set(n, Math.max(ringNodes.get(n) ?? 0, r.width));
  const entry = (r: RoadData, from: Vec2, to: Vec2, ringW: number) => {
    const len = Math.hypot(to[0] - from[0], to[1] - from[1]) || 1;
    const dx = (to[0] - from[0]) / len, dz = (to[1] - from[1]) / len;
    const back = ringW / 2 + 1.2;
    const lat = r.oneway ? 0 : r.width / 4;
    giveWay(tb, to[0] - dx * back + dz * lat, to[1] - dz * back - dx * lat, dx, dz, r.oneway ? r.width : r.width / 2);
  };
  for (const r of net.roads) {
    if (r.roundabout) continue;
    const n = r.nodes.length;
    const last = ringNodes.get(r.nodes[n - 1]);
    if (last !== undefined) entry(r, r.points[n - 2], r.points[n - 1], last);
    const first = ringNodes.get(r.nodes[0]);
    if (first !== undefined && !r.oneway) entry(r, r.points[1], r.points[0], first);
  }
}

export function buildMarkings(net: RoadNetwork, file: RoadsFile, zones: JunctionZone[]): { white: THREE.BufferGeometry; yellow: THREE.BufferGeometry } {
  const white = new TriBuilder();
  const yellow = new TriBuilder();
  for (const r of net.roads) {
    const pts = densify(r.points, 4);
    const half = r.width / 2;
    if (!r.oneway && r.width >= 5) dashes(white, pts, 0, 3, 9, 0.12, zones);
    if (r.oneway && r.lanes >= 2) dashes(white, pts, 0, 3, 9, 0.12, zones);
    if (YELLOW_TYPES.has(r.highway) && !r.roundabout) {
      for (const side of [-1, 1]) {
        solid(yellow, pts, side * (half - 0.3), 0.09, zones);
        solid(yellow, pts, side * (half - 0.48), 0.09, zones);
      }
    } else if (r.roundabout) {
      solid(white, pts, -(half - 0.3), 0.12, []);
    }
  }
  roundaboutEntries(white, net);
  for (const sig of file.signals) {
    for (const sl of stopLinesFor(sig, zones)) white.flatRect(sl.x, sl.z, -sl.dz, sl.dx, sl.length, 0.3, Y);
  }
  for (const c of file.crossings) {
    if (!c.zebra) continue;
    const [cx, cz] = c.pos;
    const [dx, dz] = c.dir;
    const rx = -dz, rz = dx;
    for (let w = -c.width / 2 + 0.4; w <= c.width / 2 - 0.3; w += 1.0) {
      white.flatRect(cx + rx * w, cz + rz * w, dx, dz, 3, 0.5, Y);
    }
    giveWay(white, cx - dx * 2.6, cz - dz * 2.6, dx, dz, c.width);
    giveWay(white, cx + dx * 2.6, cz + dz * 2.6, -dx, -dz, c.width);
  }
  return { white: white.build(), yellow: yellow.build() };
}
