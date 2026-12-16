/** Slip-based tyre model (simplified Pacejka "magic formula" + friction circle). */
export interface TyreInput {
  load: number; // N (from suspension → captures weight transfer)
  vLong: number; // m/s along wheel heading
  vLat: number; // m/s across wheel
  mu: number;
  drive: number; // N requested from the drivetrain (signed)
  brake: number; // N brake magnitude (≥0)
  handbrake: boolean;
  abs: boolean; // anti-lock assist
  tc: boolean; // traction control assist
  massShare: number; // kg supported by this wheel
  dt: number;
}

export interface TyreOutput {
  fx: number;
  fy: number;
  locked: boolean;
  spinning: boolean;
  slipAngle: number;
}

const B = 9; // stiffness factor
const C = 1.45; // shape factor → peak near 0.12 rad
const ROLLING = 0.012;

export function tyreForces(t: TyreInput): TyreOutput {
  const peak = t.mu * t.load;
  const speed = Math.abs(t.vLong);
  const dir = Math.sign(t.vLong) || 0;

  // --- Lateral: slip-angle curve at speed, velocity-damping near standstill (avoids jitter).
  const slipAngle = Math.atan2(t.vLat, Math.max(speed, 0.6));
  const fSlip = -peak * Math.sin(C * Math.atan(B * slipAngle));
  const fLow = Math.max(-peak, Math.min(peak, (-t.vLat * t.massShare) / t.dt * 0.6));
  const blend = Math.min(1, speed / 3);
  let fy = fLow * (1 - blend) + fSlip * blend;

  // --- Longitudinal: drive, brakes, rolling resistance.
  let locked = false;
  let spinning = false;
  const stopCap = (speed * t.massShare) / t.dt; // force that would stop this wheel's mass this step
  let brake = t.brake;
  if (t.abs) brake = Math.min(brake, peak * 0.95);
  else if ((brake > peak * 1.05 || t.handbrake) && speed > 0.8) locked = true;

  let fx: number;
  if (locked) {
    fx = -dir * Math.min(peak * 0.75, stopCap); // sliding friction
    fy *= 0.25; // a locked tyre can't steer
  } else {
    let drive = t.drive;
    if (t.tc) drive = Math.max(-peak * 0.92, Math.min(peak * 0.92, drive));
    else if (Math.abs(drive) > peak) {
      spinning = true;
      drive = Math.sign(drive) * peak * 0.8;
      fy *= 0.45;
    }
    const brakeF = t.handbrake ? peak : brake;
    fx = drive - dir * Math.min(brakeF, stopCap + Math.abs(drive)) - t.vLong * ROLLING * t.massShare * 0.6;
    if (speed < 0.3 && brakeF > Math.abs(drive)) fx = Math.max(-stopCap, Math.min(stopCap, -t.vLong * t.massShare / t.dt));
  }

  // --- Friction circle: combined grip can't exceed the peak.
  const total = Math.hypot(fx, fy);
  if (total > peak * 1.02 && total > 0) {
    const k = (peak * 1.02) / total;
    fx *= k;
    fy *= k;
  }
  return { fx, fy, locked, spinning, slipAngle };
}
