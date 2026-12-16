import type { SignalData } from '../types/map';
import type { JunctionZone } from './geomUtils';
import { stopLinesFor, type StopLine } from './signalLayout';

export type LightState = 'red' | 'redAmber' | 'green' | 'amber';

/**
 * UK sequence per head: Red → Red+Amber → Green → Amber → Red.
 * Two opposing phases per junction share one 38 s cycle with all-red clearance.
 */
const GREEN = 12, AMBER = 3, ALL_RED = 2, RED_AMBER = 2;
const HALF = GREEN + AMBER + ALL_RED + RED_AMBER; // 19 s
export const CYCLE = HALF * 2;

export function phaseState(t: number): LightState {
  const c = ((t % CYCLE) + CYCLE) % CYCLE;
  if (c < GREEN) return 'green';
  if (c < GREEN + AMBER) return 'amber';
  if (c >= CYCLE - RED_AMBER) return 'redAmber';
  return 'red';
}

export interface SignalHead {
  stop: StopLine;
  phase: 0 | 1;
  offset: number;
  state: LightState;
}

export class TrafficSignalSystem {
  readonly heads: SignalHead[] = [];
  time = 0;

  constructor(signals: SignalData[], zones: JunctionZone[]) {
    // Cluster signal nodes within 35 m into one junction controller.
    const groups: SignalData[][] = [];
    for (const s of signals) {
      const g = groups.find((gr) => gr.some((o) => Math.hypot(o.pos[0] - s.pos[0], o.pos[1] - s.pos[1]) < 35));
      if (g) g.push(s); else groups.push([s]);
    }
    groups.forEach((g, gi) => {
      const lines = g.flatMap((s) => stopLinesFor(s, zones));
      if (!lines.length) return;
      const ref = lines[0];
      const offset = (gi * 11.3) % CYCLE;
      for (const stop of lines) {
        const parallel = Math.abs(stop.dx * ref.dx + stop.dz * ref.dz) > 0.7;
        this.heads.push({ stop, phase: parallel ? 0 : 1, offset, state: 'red' });
      }
    });
    this.update(0);
  }

  update(dt: number): void {
    this.time += dt;
    for (const h of this.heads) h.state = phaseState(this.time + h.offset - h.phase * HALF);
  }
}

export const isStopAspect = (s: LightState): boolean => s === 'red' || s === 'redAmber';
