import * as THREE from 'three';
import type { BuildingData, Vec2, WallMaterial } from '../types/map';
import { TriBuilder } from './geomUtils';

export interface WallBox { x: number; z: number; y: number; hx: number; hy: number; hz: number; rotY: number }

type RGB = [number, number, number];
const FLOOR_H = 3.1;
const BAY_W = 3;
const PASTELS: RGB[] = [[0.98, 0.84, 0.82], [0.99, 0.93, 0.72], [0.78, 0.88, 0.96], [0.8, 0.94, 0.84], [0.97, 0.95, 0.9], [0.93, 0.83, 0.94], [1, 1, 1]];

function rand(n: number): number {
  const x = Math.sin(n * 12.9898) * 43758.5453;
  return x - Math.floor(x);
}

function tint(b: BuildingData): RGB {
  const r = rand(b.id);
  if (b.wall === 'render') return PASTELS[Math.floor(r * PASTELS.length)];
  const k = 0.85 + r * 0.25;
  return [k, k, k];
}

/** Minimum-area oriented rectangle of a polygon (rotating-calipers over edge directions). */
function obb(pts: Vec2[]) {
  let best = { area: Infinity, cx: 0, cz: 0, ux: 1, uz: 0, hl: 0, hw: 0 };
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i], b = pts[(i + 1) % pts.length];
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const ux = (b[0] - a[0]) / l, uz = (b[1] - a[1]) / l;
    let minU = Infinity, maxU = -Infinity, minV = Infinity, maxV = -Infinity;
    for (const [x, z] of pts) {
      const u = x * ux + z * uz, v = -x * uz + z * ux;
      minU = Math.min(minU, u); maxU = Math.max(maxU, u); minV = Math.min(minV, v); maxV = Math.max(maxV, v);
    }
    const area = (maxU - minU) * (maxV - minV);
    if (area < best.area) {
      const cu = (minU + maxU) / 2, cv = (minV + maxV) / 2;
      best = { area, cx: cu * ux - cv * uz, cz: cu * uz + cv * ux, ux, uz, hl: (maxU - minU) / 2, hw: (maxV - minV) / 2 };
    }
  }
  if (best.hw > best.hl) best = { ...best, ux: -best.uz, uz: best.ux, hl: best.hw, hw: best.hl };
  return best;
}

function polyArea(pts: Vec2[]): number {
  let s = 0;
  for (let i = 0; i < pts.length; i++) { const a = pts[i], b = pts[(i + 1) % pts.length]; s += a[0] * b[1] - b[0] * a[1]; }
  return Math.abs(s / 2);
}

const v3 = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

/** Add a triangle, flipping winding so its normal faces `out`. */
function orientTri(tb: TriBuilder, a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3, out: THREE.Vector3, color: RGB, uvScale = 3): void {
  const n = new THREE.Vector3().subVectors(b, a).cross(new THREE.Vector3().subVectors(c, a));
  const [p, q] = n.dot(out) >= 0 ? [b, c] : [c, b];
  const proj = (v: THREE.Vector3) => (Math.abs(out.y) > 0.5 ? [v.x / uvScale, v.z / uvScale] : [(v.x + v.z) / uvScale, v.y / uvScale]);
  tb.tri(a, p, q, undefined, [...proj(a), ...proj(p), ...proj(q)], color);
}

function pitchedRoof(roofs: TriBuilder, walls: TriBuilder, b: BuildingData, color: RGB): boolean {
  const box = obb(b.footprint);
  if (polyArea(b.footprint) / (4 * box.hl * box.hw) < 0.82) return false;
  const { cx, cz, ux, uz } = box;
  const vx = -uz, vz = ux;
  const hl = box.hl + 0.25, hw = box.hw + 0.25; // eaves overhang
  const h = b.height, rh = Math.min(box.hw * 0.75, 3.6);
  const P = (u: number, v: number, y: number) => v3(cx + ux * u + vx * v, y, cz + uz * u + vz * v);
  const ridge = b.roof === 'hipped' ? Math.max(0, hl - hw) : hl;
  const slate: RGB = [1, 1, 1];
  for (const s of [1, -1]) {
    const out = v3(vx * s, 1, vz * s);
    const e0 = P(-hl, hw * s, h), e1 = P(hl, hw * s, h), r1 = P(ridge, 0, h + rh), r0 = P(-ridge, 0, h + rh);
    orientTri(roofs, e0, e1, r1, out, slate);
    orientTri(roofs, e0, r1, r0, out, slate);
    const endOut = v3(ux * s, b.roof === 'hipped' ? 1 : 0, uz * s);
    const g0 = P(hl * s, -hw, h), g1 = P(hl * s, hw, h), apex = P(ridge * s, 0, h + rh);
    orientTri(b.roof === 'hipped' ? roofs : walls, g0, g1, apex, endOut, b.roof === 'hipped' ? slate : color);
  }
  return true;
}

export interface BuildingMeshes {
  walls: Record<WallMaterial, THREE.BufferGeometry>;
  slate: THREE.BufferGeometry;
  flat: THREE.BufferGeometry;
  boxes: WallBox[];
}

export function buildBuildingMeshes(buildings: BuildingData[]): BuildingMeshes {
  const walls: Record<WallMaterial, TriBuilder> = { brick: new TriBuilder(), render: new TriBuilder(), stone: new TriBuilder() };
  const slate = new TriBuilder();
  const flat = new TriBuilder();
  const boxes: WallBox[] = [];
  for (const b of buildings) {
    const tb = walls[b.wall];
    const color = tint(b);
    const fp = b.footprint;
    let run = 0;
    for (let i = 0; i < fp.length; i++) {
      const [ax, az] = fp[i], [bx, bz] = fp[(i + 1) % fp.length];
      const len = Math.hypot(bx - ax, bz - az);
      if (len < 0.01) continue;
      const nx = -(bz - az) / len, nz = (bx - ax) / len;
      const u0 = run / BAY_W, u1 = (run + len) / BAY_W, vTop = b.height / FLOOR_H;
      tb.quad(v3(ax, 0, az), v3(bx, 0, bz), v3(bx, b.height, bz), v3(ax, b.height, az), { x: nx, y: 0, z: nz }, [u0, 0, u1, vTop], color);
      run += len;
      boxes.push({ x: (ax + bx) / 2 - nx * 0.2, z: (az + bz) / 2 - nz * 0.2, y: b.height / 2, hx: len / 2, hy: b.height / 2, hz: 0.2, rotY: Math.atan2(-(bz - az), bx - ax) });
    }
    if (b.roof !== 'flat' && pitchedRoof(slate, tb, b, color)) continue;
    const contour = fp.map(([x, z]) => new THREE.Vector2(x, z));
    for (const [i, j, k] of THREE.ShapeUtils.triangulateShape(contour, [])) {
      orientTri(flat, v3(fp[i][0], b.height, fp[i][1]), v3(fp[j][0], b.height, fp[j][1]), v3(fp[k][0], b.height, fp[k][1]), v3(0, 1, 0), [1, 1, 1], 6);
    }
  }
  return {
    walls: { brick: walls.brick.build(), render: walls.render.build(), stone: walls.stone.build() },
    slate: slate.build(),
    flat: flat.build(),
    boxes,
  };
}
