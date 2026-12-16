import type { SignalApproach, SignalData } from '../types/map';
import type { JunctionZone } from './geomUtils';

export interface StopLine {
  signalId: number;
  /** Centre of the stop line (on the approach's own half of the road). */
  x: number;
  z: number;
  /** Direction of travel. */
  dx: number;
  dz: number;
  /** Lateral span of the line (m) and its centre's offset from the road centreline. */
  length: number;
  approach: SignalApproach;
  /** Where the signal head stands (left kerb, UK). */
  poleX: number;
  poleZ: number;
}

/** Stop lines sit before the junction box on the LEFT half of the carriageway (UK). */
export function stopLinesFor(sig: SignalData, zones: JunctionZone[]): StopLine[] {
  const [sx, sz] = sig.pos;
  const zone = zones.find((z) => Math.hypot(z.x - sx, z.z - sz) < 0.5);
  const setback = zone ? zone.r + 1.2 : 2;
  return sig.approaches.map((a) => {
    const [dx, dz] = a.dir;
    const lx = dz, lz = -dx; // left of travel
    const half = a.width / 2;
    const cx = sx - dx * setback, cz = sz - dz * setback;
    const lat = a.oneway ? 0 : half / 2;
    return {
      signalId: sig.id,
      x: cx + lx * lat,
      z: cz + lz * lat,
      dx, dz,
      length: a.oneway ? a.width : half,
      approach: a,
      poleX: cx + lx * (half + 0.8),
      poleZ: cz + lz * (half + 0.8),
    };
  });
}
