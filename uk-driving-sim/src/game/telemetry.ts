/**
 * Per-frame vehicle telemetry. Mutated in the physics loop, read by the HUD's own rAF loop.
 * Deliberately NOT React/zustand state so the 60 Hz loop never triggers re-renders.
 */
export const telemetry = {
  speedMph: 0,
  rpm: 0,
  gear: 'N',
  throttle: 0,
  brake: 0,
  clutch: 0,
  stalled: false,
  /** Bearing to the next navigation waypoint relative to car heading (rad, + = right). */
  navBearing: 0,
  navDistance: 0,
  x: 0,
  z: 0,
  heading: 0,
};
