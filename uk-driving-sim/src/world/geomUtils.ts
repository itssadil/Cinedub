import * as THREE from 'three';
import type { Vec2 } from '../types/map';

/** Accumulates non-indexed triangles with up-facing (or given) normals. */
export class TriBuilder {
  pos: number[] = [];
  nrm: number[] = [];
  uv: number[] = [];
  col: number[] = [];

  tri(a: THREE.Vector3Like, b: THREE.Vector3Like, c: THREE.Vector3Like, n?: THREE.Vector3Like, uvs?: number[], color?: [number, number, number]): void {
    this.pos.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);
    if (n) for (let i = 0; i < 3; i++) this.nrm.push(n.x, n.y, n.z);
    else {
      const ab = new THREE.Vector3().subVectors(b as THREE.Vector3, a as THREE.Vector3);
      const ac = new THREE.Vector3().subVectors(c as THREE.Vector3, a as THREE.Vector3);
      const nn = ab.cross(ac).normalize();
      for (let i = 0; i < 3; i++) this.nrm.push(nn.x, nn.y, nn.z);
    }
    this.uv.push(...(uvs ?? [0, 0, 1, 0, 1, 1]));
    if (color) for (let i = 0; i < 3; i++) this.col.push(...color);
  }

  /** Quad a-b-c-d (counter-clockwise seen from the normal side). */
  quad(a: THREE.Vector3Like, b: THREE.Vector3Like, c: THREE.Vector3Like, d: THREE.Vector3Like, n?: THREE.Vector3Like, uv?: [number, number, number, number], color?: [number, number, number]): void {
    const [u0, v0, u1, v1] = uv ?? [0, 0, 1, 1];
    this.tri(a, b, c, n, [u0, v0, u1, v0, u1, v1], color);
    this.tri(a, c, d, n, [u0, v0, u1, v1, u0, v1], color);
  }

  /** Flat rectangle on the ground centred at (cx,cz), long axis along (dx,dz). */
  flatRect(cx: number, cz: number, dx: number, dz: number, length: number, width: number, y: number): void {
    const hl = length / 2, hw = width / 2;
    const rx = -dz, rz = dx; // right vector
    const p = (l: number, w: number) => ({ x: cx + dx * l + rx * w, y, z: cz + dz * l + rz * w });
    this.quad(p(-hl, -hw), p(-hl, hw), p(hl, hw), p(hl, -hw), UP);
  }

  build(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nrm, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    if (this.col.length) g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    g.computeBoundingSphere();
    return g;
  }
}

export const UP = { x: 0, y: 1, z: 0 };

/** Resample a polyline so no segment exceeds `step` metres (original vertices kept). */
export function densify(points: Vec2[], step: number): Vec2[] {
  const out: Vec2[] = [points[0]];
  for (let i = 1; i < points.length; i++) {
    const [ax, az] = points[i - 1];
    const [bx, bz] = points[i];
    const n = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / step));
    for (let k = 1; k <= n; k++) out.push([ax + ((bx - ax) * k) / n, az + ((bz - az) * k) / n]);
  }
  return out;
}

/** Per-vertex miter right-vectors (scaled so offset width stays constant around bends). */
export function miterNormals(points: Vec2[], closed: boolean): Vec2[] {
  const n = points.length;
  const segN = (i: number): Vec2 => {
    const [ax, az] = points[i];
    const [bx, bz] = points[i + 1];
    const l = Math.hypot(bx - ax, bz - az) || 1;
    return [-(bz - az) / l, (bx - ax) / l];
  };
  const out: Vec2[] = [];
  for (let i = 0; i < n; i++) {
    let prev: Vec2 | null = i > 0 ? segN(i - 1) : closed ? segN(n - 2) : null;
    let next: Vec2 | null = i < n - 1 ? segN(i) : closed ? segN(0) : null;
    if (!prev) prev = next!;
    if (!next) next = prev;
    let mx = prev[0] + next[0], mz = prev[1] + next[1];
    const ml = Math.hypot(mx, mz) || 1;
    mx /= ml; mz /= ml;
    const scale = Math.min(2, 1 / Math.max(0.3, mx * next[0] + mz * next[1]));
    out.push([mx * scale, mz * scale]);
  }
  return out;
}

export function isClosed(points: Vec2[]): boolean {
  const a = points[0], b = points[points.length - 1];
  return points.length > 3 && Math.hypot(a[0] - b[0], a[1] - b[1]) < 0.01;
}

/** Junction centres with a clearance radius, for skipping kerbs/markings inside junction boxes. */
export interface JunctionZone { x: number; z: number; r: number }

export function nearJunction(zones: JunctionZone[], x: number, z: number, extra = 0): boolean {
  for (const j of zones) {
    const dx = x - j.x, dz = z - j.z;
    const r = j.r + extra;
    if (dx * dx + dz * dz < r * r) return true;
  }
  return false;
}
