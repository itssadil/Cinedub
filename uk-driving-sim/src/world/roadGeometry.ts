import * as THREE from 'three';
import type { RoadData, Vec2 } from '../types/map';
import { densify, isClosed, miterNormals, nearJunction, TriBuilder, UP, type JunctionZone } from './geomUtils';
import type { RoadNetwork } from './roadNetwork';

export const KERB_H = 0.1;
const KERB_W = 0.25;

export interface RoundaboutIsland { x: number; z: number; r: number }

export interface RoadMeshes {
  tarmac: THREE.BufferGeometry;
  kerbs: THREE.BufferGeometry;
  islands: RoundaboutIsland[];
  zones: JunctionZone[];
  /** Triangle soup (tarmac + kerb tops) for the static Rapier trimesh. */
  collider: { vertices: Float32Array; indices: Uint32Array };
}

export function junctionZones(net: RoadNetwork): JunctionZone[] {
  const maxW = new Map<number, number>();
  for (const r of net.roads) for (const id of r.nodes) maxW.set(id, Math.max(maxW.get(id) ?? 0, r.width));
  const zones: JunctionZone[] = [];
  for (const [id, w] of maxW) {
    if (!net.isJunction(id)) continue;
    const [x, z] = net.nodePos.get(id)!;
    zones.push({ x, z, r: w / 2 + 1.2 });
  }
  return zones;
}

function ribbon(tb: TriBuilder, pts: Vec2[], nrm: Vec2[], w0: number, w1: number, y: number): void {
  for (let i = 0; i < pts.length - 1; i++) {
    const [ax, az] = pts[i], [bx, bz] = pts[i + 1];
    const [nax, naz] = nrm[i], [nbx, nbz] = nrm[i + 1];
    tb.quad(
      { x: ax + nax * w0, y, z: az + naz * w0 },
      { x: ax + nax * w1, y, z: az + naz * w1 },
      { x: bx + nbx * w1, y, z: bz + nbz * w1 },
      { x: bx + nbx * w0, y, z: bz + nbz * w0 },
      UP,
    );
  }
}

function disc(tb: TriBuilder, x: number, z: number, r: number, y: number, segs = 20): void {
  for (let i = 0; i < segs; i++) {
    const a0 = (i / segs) * Math.PI * 2, a1 = ((i + 1) / segs) * Math.PI * 2;
    tb.tri({ x, y, z }, { x: x + Math.cos(a1) * r, y, z: z + Math.sin(a1) * r }, { x: x + Math.cos(a0) * r, y, z: z + Math.sin(a0) * r }, UP);
  }
}

function kerbSide(tb: TriBuilder, top: TriBuilder, pts: Vec2[], nrm: Vec2[], half: number, side: 1 | -1, zones: JunctionZone[]): void {
  for (let i = 0; i < pts.length - 1; i++) {
    const [ax, az] = pts[i], [bx, bz] = pts[i + 1];
    const [nax, naz] = nrm[i], [nbx, nbz] = nrm[i + 1];
    const e0 = half * side, e1 = (half + KERB_W) * side;
    if (nearJunction(zones, ax + nax * e0, az + naz * e0) || nearJunction(zones, bx + nbx * e0, bz + nbz * e0)) continue;
    const pA0 = { x: ax + nax * e0, y: KERB_H, z: az + naz * e0 };
    const pA1 = { x: ax + nax * e1, y: KERB_H, z: az + naz * e1 };
    const pB0 = { x: bx + nbx * e0, y: KERB_H, z: bz + nbz * e0 };
    const pB1 = { x: bx + nbx * e1, y: KERB_H, z: bz + nbz * e1 };
    const [lo, hi] = side > 0 ? [pA0, pA1] : [pA1, pA0];
    const [lo2, hi2] = side > 0 ? [pB0, pB1] : [pB1, pB0];
    tb.quad(lo, hi, hi2, lo2, UP);
    top.quad(lo, hi, hi2, lo2, UP);
    const face = { x: -nax * side, y: 0, z: -naz * side };
    tb.quad({ ...pA0, y: -0.02 }, { ...pB0, y: -0.02 }, pB0, pA0, face, undefined, undefined);
  }
}

/** Group roundabout ways by shared nodes and fit a circle to each group. */
function roundaboutIslands(roads: RoadData[]): RoundaboutIsland[] {
  const rb = roads.filter((r) => r.roundabout);
  const parent = rb.map((_, i) => i);
  const find = (i: number): number => (parent[i] === i ? i : (parent[i] = find(parent[i])));
  const owner = new Map<number, number>();
  rb.forEach((r, i) => r.nodes.forEach((n) => {
    const o = owner.get(n);
    if (o !== undefined) parent[find(i)] = find(o); else owner.set(n, i);
  }));
  const groups = new Map<number, RoadData[]>();
  rb.forEach((r, i) => groups.set(find(i), [...(groups.get(find(i)) ?? []), r]));
  const out: RoundaboutIsland[] = [];
  for (const g of groups.values()) {
    const pts = g.flatMap((r) => r.points);
    const cx = pts.reduce((s, p) => s + p[0], 0) / pts.length;
    const cz = pts.reduce((s, p) => s + p[1], 0) / pts.length;
    const radii = pts.map((p) => Math.hypot(p[0] - cx, p[1] - cz));
    const mean = radii.reduce((s, v) => s + v, 0) / radii.length;
    const spread = Math.max(...radii) - Math.min(...radii);
    const w = Math.max(...g.map((r) => r.width));
    if (mean > 6 && spread < mean * 0.5) out.push({ x: cx, z: cz, r: Math.max(1.5, mean - w / 2 - KERB_W) });
  }
  return out;
}

export function buildRoadMeshes(net: RoadNetwork): RoadMeshes {
  const zones = junctionZones(net);
  const tarmac = new TriBuilder();
  const kerbs = new TriBuilder();
  const tops = new TriBuilder();
  for (const r of net.roads) {
    const pts = densify(r.points, 2.5);
    const nrm = miterNormals(pts, isClosed(r.points));
    const half = r.width / 2;
    ribbon(tarmac, pts, nrm, -half, half, 0);
    kerbSide(kerbs, tops, pts, nrm, half, 1, zones);
    kerbSide(kerbs, tops, pts, nrm, half, -1, zones);
  }
  for (const z of zones) disc(tarmac, z.x, z.z, z.r, 0);

  const tg = tarmac.build();
  const p = tg.getAttribute('position') as THREE.BufferAttribute;
  const uv = tg.getAttribute('uv') as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / 5, p.getZ(i) / 5);

  const verts = new Float32Array([...tarmac.pos, ...tops.pos]);
  const indices = new Uint32Array(verts.length / 3);
  for (let i = 0; i < indices.length; i++) indices[i] = i;
  return { tarmac: tg, kerbs: kerbs.build(), islands: roundaboutIslands(net.roads), zones, collider: { vertices: verts, indices } };
}
