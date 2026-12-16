import type { Vec2 } from '../types/map';
import type { RoadNetwork } from '../world/roadNetwork';

interface Edge { to: number; len: number; roundabout: boolean }

/** Shortest-path router over OSM nodes (respects one-way streets and roundabout direction). */
export class Navigator {
  private adj = new Map<number, Edge[]>();
  destination: number | null = null;
  path: number[] = [];

  constructor(private net: RoadNetwork) {
    for (const r of net.roads) {
      for (let i = 0; i < r.nodes.length - 1; i++) {
        const a = r.nodes[i], b = r.nodes[i + 1];
        const len = dist(r.points[i], r.points[i + 1]);
        this.add(a, { to: b, len, roundabout: r.roundabout });
        if (!r.oneway) this.add(b, { to: a, len, roundabout: r.roundabout });
      }
    }
  }

  private add(from: number, e: Edge): void {
    const l = this.adj.get(from) ?? [];
    l.push(e);
    this.adj.set(from, l);
  }

  pos(id: number): Vec2 { return this.net.nodePos.get(id)!; }

  /** Random reachable junction 200–450 m away. */
  pickDestination(x: number, z: number): void {
    const cands = [...this.net.nodeDegree.keys()].filter((id) => {
      const d = dist(this.pos(id), [x, z]);
      return this.net.isJunction(id) && d > 200 && d < 450;
    });
    const pool = cands.length ? cands : [...this.net.nodeDegree.keys()];
    for (let tries = 0; tries < 8; tries++) {
      this.destination = pool[Math.floor(Math.random() * pool.length)];
      if (this.route(x, z, 0, 0)) return;
    }
  }

  /** Recompute `path` from the car's position/heading. Returns false if unreachable. */
  route(x: number, z: number, hx: number, hz: number): boolean {
    if (this.destination == null) return false;
    const hit = this.net.nearest(x, z, 60);
    if (!hit) return false;
    const r = hit.road;
    const ahead = hit.tx * hx + hit.tz * hz >= 0;
    const starts: [number, number][] = [];
    const a = r.nodes[hit.seg], b = r.nodes[hit.seg + 1];
    const da = Math.hypot(x - r.points[hit.seg][0], z - r.points[hit.seg][1]);
    const db = Math.hypot(x - r.points[hit.seg + 1][0], z - r.points[hit.seg + 1][1]);
    // Prefer continuing forward; a U-turn costs extra.
    starts.push([b, db + (ahead ? 0 : 60)]);
    if (!r.oneway) starts.push([a, da + (ahead ? 60 : 0)]);
    this.path = dijkstra(this.adj, starts, this.destination);
    return this.path.length > 0;
  }

  /** Turn-by-turn instruction for the next junction on the path. */
  instruction(x: number, z: number): { text: string; distance: number } {
    const p = this.path;
    let travelled = dist([x, z], this.pos(p[0]));
    for (let i = 0; i < p.length - 1; i++) {
      const node = p[i];
      if (i > 0) travelled += dist(this.pos(p[i - 1]), this.pos(node));
      if (!this.net.isJunction(node) || i === 0 && travelled < 4) continue;
      const prev = i > 0 ? this.pos(p[i - 1]) : ([x, z] as Vec2);
      const edge = this.adj.get(node)?.find((e) => e.to === p[i + 1]);
      if (edge?.roundabout) {
        let exits = 0;
        for (let j = i + 1; j < p.length - 1; j++) {
          const e = this.adj.get(p[j])?.find((ed) => ed.to === p[j + 1]);
          if (this.adj.get(p[j])?.some((ed) => !ed.roundabout)) exits++; // only count exits, not entries
          if (!e?.roundabout) break;
        }
        return { text: `At the roundabout, take the ${ordinal(Math.max(1, exits))} exit`, distance: travelled };
      }
      const turn = turnAngle(prev, this.pos(node), this.pos(p[i + 1]));
      if (Math.abs(turn) < 0.45) continue; // straight through — look further ahead
      return { text: turn > 0 ? 'Turn right' : 'Turn left', distance: travelled };
    }
    return { text: 'Destination ahead', distance: travelled };
  }

  /** Point ~lookahead metres along the path (for the HUD arrow). */
  lookahead(x: number, z: number, ahead = 18): Vec2 {
    let prev: Vec2 = [x, z];
    let left = ahead;
    for (const id of this.path) {
      const p = this.pos(id);
      const d = dist(prev, p);
      if (d >= left) return [prev[0] + ((p[0] - prev[0]) * left) / d, prev[1] + ((p[1] - prev[1]) * left) / d];
      left -= d;
      prev = p;
    }
    return prev;
  }
}

const dist = (a: Vec2, b: Vec2) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const ordinal = (n: number) => ['first', 'second', 'third', 'fourth', 'fifth', 'sixth'][n - 1] ?? `${n}th`;

/** Signed turn angle a→b→c in map space; + = right turn. */
function turnAngle(a: Vec2, b: Vec2, c: Vec2): number {
  const h1 = Math.atan2(b[1] - a[1], b[0] - a[0]);
  const h2 = Math.atan2(c[1] - b[1], c[0] - b[0]);
  let d = h2 - h1;
  while (d > Math.PI) d -= 2 * Math.PI;
  while (d < -Math.PI) d += 2 * Math.PI;
  return d; // z points south, so +angle is clockwise in map view = right turn
}

function dijkstra(adj: Map<number, Edge[]>, starts: [number, number][], goal: number): number[] {
  const distM = new Map<number, number>();
  const prev = new Map<number, number>();
  const heap: [number, number][] = [];
  const push = (n: number, d: number) => {
    heap.push([d, n]);
    let i = heap.length - 1;
    while (i > 0) { const p = (i - 1) >> 1; if (heap[p][0] <= heap[i][0]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; }
  };
  const pop = (): [number, number] => {
    const top = heap[0];
    const last = heap.pop()!;
    if (heap.length) {
      heap[0] = last;
      let i = 0;
      for (;;) {
        const l = 2 * i + 1, r = l + 1;
        let m = i;
        if (l < heap.length && heap[l][0] < heap[m][0]) m = l;
        if (r < heap.length && heap[r][0] < heap[m][0]) m = r;
        if (m === i) break;
        [heap[m], heap[i]] = [heap[i], heap[m]];
        i = m;
      }
    }
    return top;
  };
  for (const [n, d] of starts) { distM.set(n, d); push(n, d); }
  while (heap.length) {
    const [d, n] = pop();
    if (d > (distM.get(n) ?? Infinity)) continue;
    if (n === goal) break;
    for (const e of adj.get(n) ?? []) {
      const nd = d + e.len;
      if (nd < (distM.get(e.to) ?? Infinity)) { distM.set(e.to, nd); prev.set(e.to, n); push(e.to, nd); }
    }
  }
  if (!distM.has(goal)) return [];
  const path = [goal];
  while (prev.has(path[0])) path.unshift(prev.get(path[0])!);
  return path;
}
