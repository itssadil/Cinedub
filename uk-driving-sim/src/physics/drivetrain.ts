/**
 * Engine + clutch + 6-speed gearbox. Engine and (reflected) car inertia are integrated
 * together in sub-steps so the clutch coupling stays stable at the 60 Hz physics rate.
 */
export const IDLE_RPM = 850;
export const REDLINE_RPM = 6500;
const LIMITER_RPM = 6700;
const STALL_RPM = 480;
const ENGINE_INERTIA = 0.22; // kg·m²
const CLUTCH_K = 220; // Nm per rad/s of slip (solved implicitly)
const CLUTCH_MAX_TORQUE = 420; // Nm at full engagement
const FINAL_DRIVE = 3.94;
const EFFICIENCY = 0.9;
const RATIOS: Record<number, number> = { [-1]: -3.42, 0: 0, 1: 3.58, 2: 2.12, 3: 1.43, 4: 1.08, 5: 0.86, 6: 0.71 };
const SUBSTEPS = 8;
const RPM_TO_RAD = (2 * Math.PI) / 60;

// Torque curve of a ~1.6 L petrol hatchback (rpm, Nm at full throttle).
const TORQUE_CURVE: [number, number][] = [[0, 60], [800, 115], [1500, 160], [2500, 200], [3500, 215], [4500, 210], [5500, 190], [6500, 160], [7000, 120]];

export function engineTorque(rpm: number): number {
  for (let i = 1; i < TORQUE_CURVE.length; i++) {
    const [r1, t1] = TORQUE_CURVE[i];
    if (rpm <= r1) {
      const [r0, t0] = TORQUE_CURVE[i - 1];
      return t0 + ((t1 - t0) * (rpm - r0)) / (r1 - r0);
    }
  }
  return TORQUE_CURVE[TORQUE_CURVE.length - 1][1];
}

const friction = (rpm: number) => 10 + rpm * 0.0055;

/** Map clutch pedal (0 = up, 1 = floored) to engagement; bite point around 45–55 % travel. */
export function clutchEngagement(pedal: number): number {
  const e = Math.max(0, Math.min(1, (0.68 - pedal) / 0.36));
  return e * e * (3 - 2 * e);
}

export interface DrivetrainInput {
  throttle: number;
  clutchPedal: number;
  /** Driven-wheel angular speed (rad/s, + forward). */
  wheelOmega: number;
  /** Car mass × wheelRadius² (reflected through the gearbox internally). */
  carInertia: number;
}

export class Drivetrain {
  rpm = IDLE_RPM;
  gear = 0; // -1 R, 0 N, 1..6
  running = true;
  automatic = true;
  engagement = 1;
  private shiftCooldown = 0;

  ratio(g = this.gear): number {
    return RATIOS[g] * FINAL_DRIVE;
  }

  /** Returns total torque (Nm) delivered to the driven axle, + forward. */
  step(dt: number, inp: DrivetrainInput): number {
    this.shiftCooldown = Math.max(0, this.shiftCooldown - dt);
    const ratio = this.ratio();
    let pedal = inp.clutchPedal;
    if (this.automatic) {
      this.autoShift(inp.throttle);
      // Torque-converter feel: slip at low rpm, lock up above ~2000 rpm; never stalls.
      pedal = this.gear === 0 ? 1 : 0.68 - 0.36 * Math.max(0.12, Math.min(1, (this.rpm - 750) / 1300));
      if (this.shiftCooldown > 0.35) pedal = 1;
    }
    this.engagement = this.gear === 0 ? 0 : clutchEngagement(pedal);
    const h = dt / SUBSTEPS;
    const reflected = ratio !== 0 ? inp.carInertia / (ratio * ratio) : 1;
    let we = this.rpm * RPM_TO_RAD;
    let ww = inp.wheelOmega * ratio;
    let tcSum = 0;
    for (let s = 0; s < SUBSTEPS; s++) {
      const rpm = we / RPM_TO_RAD;
      let te = -friction(rpm);
      if (this.running) {
        const idleThrottle = Math.max(0, Math.min(0.22, (IDLE_RPM - rpm) / 400));
        const thr = rpm > LIMITER_RPM ? 0 : Math.max(inp.throttle, idleThrottle);
        te = engineTorque(rpm) * thr - friction(rpm) * (1 - thr * 0.6);
      }
      // Implicit clutch solve: stable even when the wheel side is light (wheelspin).
      const cap = CLUTCH_MAX_TORQUE * this.engagement;
      const invSum = 1 / ENGINE_INERTIA + (ratio !== 0 ? 1 / reflected : 0);
      const slipNext = (we - ww + (h * te) / ENGINE_INERTIA) / (1 + h * CLUTCH_K * invSum);
      const tc = Math.max(-cap, Math.min(cap, CLUTCH_K * slipNext));
      we += ((te - tc) / ENGINE_INERTIA) * h;
      if (ratio !== 0) ww += (tc / reflected) * h;
      if (!this.running) we = Math.max(0, we);
      tcSum += tc;
    }
    this.rpm = Math.max(0, we / RPM_TO_RAD);
    if (this.running && !this.automatic && this.rpm < STALL_RPM) this.stall();
    if (this.automatic && this.rpm < 600) { this.rpm = 600; this.running = true; }
    return ratio === 0 ? 0 : (tcSum / SUBSTEPS) * ratio * EFFICIENCY;
  }

  private stalled = false;
  get isStalled(): boolean { return this.stalled; }

  private stall(): void {
    this.running = false;
    this.stalled = true;
  }

  /** Manual shifting: changing into a gear needs the clutch down. Returns an error message or null. */
  shift(dir: 1 | -1, clutchPedal: number): string | null {
    const target = Math.max(-1, Math.min(6, this.gear + dir));
    if (target === this.gear) return null;
    if (target !== 0 && clutchPedal < 0.7) return 'Press the clutch (C) to change gear';
    this.gear = target;
    return null;
  }

  ignition(clutchPedal: number): string | null {
    if (this.running) return null;
    if (this.gear !== 0 && clutchPedal < 0.7) return 'Select neutral or press the clutch (C) to start';
    this.running = true;
    this.stalled = false;
    this.rpm = IDLE_RPM + 300;
    return 'Engine started';
  }

  setAutomatic(auto: boolean): void {
    this.automatic = auto;
    this.running = true;
    this.stalled = false;
    if (auto && this.gear > 0) this.gear = 1;
    if (!auto) this.gear = 0;
  }

  private autoShift(throttle: number): void {
    if (this.gear <= 0 || this.shiftCooldown > 0) return;
    const up = 2300 + 3400 * throttle;
    const down = 1250 + 1500 * throttle;
    if (this.rpm > up && this.gear < 6) { this.gear++; this.shiftCooldown = 0.6; }
    else if (this.rpm < down && this.gear > 1) { this.gear--; this.shiftCooldown = 0.6; }
  }

  reset(): void {
    this.rpm = IDLE_RPM;
    this.running = true;
    this.stalled = false;
    this.gear = this.automatic ? 1 : 0;
  }

  get label(): string {
    if (this.gear === -1) return 'R';
    if (this.gear === 0) return 'N';
    return this.automatic ? 'D' : String(this.gear);
  }
}
