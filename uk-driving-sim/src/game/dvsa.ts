import { useGameStore, type FaultSeverity } from '../store/useGameStore';
import { nearJunction, type JunctionZone } from '../world/geomUtils';
import type { RoadNetwork } from '../world/roadNetwork';
import { isStopAspect, type TrafficSignalSystem } from '../world/trafficSignals';

export interface CarSample {
  x: number;
  z: number;
  /** Unit heading in the ground plane. */
  hx: number;
  hz: number;
  speedMs: number; // signed, + forward
}

const MPH = 2.23694;

/**
 * DVSA-style examiner. Faults are pushed to the store only when an "episode" starts,
 * so holding a fault condition records it once (as a real examiner would).
 */
export class DvsaMonitor {
  private speedingT = 0;
  private speedingLevel: FaultSeverity | null = null;
  private wrongSideT = 0;
  private wrongSideFlag = false;
  private wrongWayT = 0;
  private wrongWayFlag = false;
  private offRoadFlag = false;
  private onRoadT = 0;
  private lastCollision = -10;
  private time = 0;
  private prevAlong: number[];
  private lastLimit = -1;
  private lastRoad = '';

  constructor(private net: RoadNetwork, private zones: JunctionZone[], private signals: TrafficSignalSystem) {
    this.prevAlong = signals.heads.map(() => NaN);
  }

  private fault(sev: FaultSeverity, label: string, learner: boolean): void {
    if (!learner) return;
    const s = useGameStore.getState();
    s.addFault(sev, label);
  }

  collision(learner: boolean): void {
    if (this.time - this.lastCollision < 3) return;
    this.lastCollision = this.time;
    this.fault('dangerous', 'Collision with a building or wall', learner);
  }

  update(dt: number, car: CarSample, learner: boolean): void {
    this.time += dt;
    const store = useGameStore.getState();
    const hit = this.net.nearest(car.x, car.z, 40);
    const mph = Math.abs(car.speedMs) * MPH;

    // --- Road info / speed limit (store only touched on change).
    if (hit && (hit.road.maxspeedMph !== this.lastLimit || hit.road.name !== this.lastRoad) && hit.dist < hit.road.width / 2 + 2) {
      this.lastLimit = hit.road.maxspeedMph;
      this.lastRoad = hit.road.name;
      store.setRoadInfo(this.lastLimit, this.lastRoad);
    }
    const limit = this.lastLimit > 0 ? this.lastLimit : 30;

    // --- Speeding: tiered by how far over the limit.
    const over = mph - limit;
    const level: FaultSeverity | null = over > 15 ? 'dangerous' : over > 5 ? 'serious' : over > 1 ? 'driving' : null;
    if (level) this.speedingT += dt; else { this.speedingT = 0; this.speedingLevel = null; }
    const rank = { driving: 1, serious: 2, dangerous: 3 } as const;
    if (level && this.speedingT > 2 && (!this.speedingLevel || rank[level] > rank[this.speedingLevel])) {
      this.speedingLevel = level;
      this.fault(level, `Speeding: ${Math.round(mph)} mph in a ${limit} mph zone`, learner);
    }
    const speeding = over > 1;
    if (speeding !== store.speeding) store.setSpeeding(speeding);

    if (!hit) return;
    const road = hit.road;
    const dir = Math.sign(hit.tx * car.hx + hit.tz * car.hz) || 1;
    const moving = car.speedMs > 2;
    const inJunction = nearJunction(this.zones, car.x, car.z, 4);

    // --- Mounting the kerb / leaving the carriageway.
    const offRoad = hit.dist > road.width / 2 + 0.6 && !inJunction;
    if (offRoad && !this.offRoadFlag && Math.abs(car.speedMs) > 1) {
      this.offRoadFlag = true;
      this.fault('driving', 'Mounted the kerb', learner);
    }
    this.onRoadT = offRoad ? 0 : this.onRoadT + dt;
    if (this.onRoadT > 2) this.offRoadFlag = false;

    // --- Keep left: two-way roads only, outside junction boxes.
    const travelOffset = hit.offset * dir; // + = right of our direction of travel
    const wrongSide = moving && !road.oneway && road.width >= 4.5 && !inJunction && travelOffset > 0.7 && hit.dist < road.width / 2 + 0.5;
    this.wrongSideT = wrongSide ? this.wrongSideT + dt : 0;
    if (this.wrongSideT > 1.5 && !this.wrongSideFlag) {
      this.wrongSideFlag = true;
      this.fault('serious', 'Driving on the right-hand side of the road', learner);
    }
    if (this.wrongSideT === 0 && travelOffset < 0) this.wrongSideFlag = false;

    // --- Wrong way down a one-way street / anticlockwise on a roundabout.
    const wrongWay = moving && road.oneway && dir < 0 && !inJunction;
    this.wrongWayT = wrongWay ? this.wrongWayT + dt : 0;
    if (this.wrongWayT > 1 && !this.wrongWayFlag) {
      this.wrongWayFlag = true;
      this.fault('dangerous', road.roundabout ? 'Wrong way round a roundabout' : 'Wrong way down a one-way street', learner);
    }
    if (!wrongWay && this.wrongWayT === 0 && dir > 0) this.wrongWayFlag = false;

    // --- Red light: crossing an active stop line on red / red+amber.
    this.signals.heads.forEach((h, i) => {
      const s = h.stop;
      const along = (car.x - s.x) * s.dx + (car.z - s.z) * s.dz;
      const lat = (car.x - s.x) * -s.dz + (car.z - s.z) * s.dx;
      const prev = this.prevAlong[i];
      this.prevAlong[i] = along;
      if (Math.abs(lat) > s.length / 2 + 1 || Math.abs(along) > 6) return;
      if (prev < 0 && along >= 0 && car.speedMs > 0.5 && isStopAspect(h.state)) {
        this.fault('serious', 'Failed to comply with a red traffic light', learner);
      }
    });
  }
}
