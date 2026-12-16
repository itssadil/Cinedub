import type RAPIER from '@dimforge/rapier3d-compat';
import * as THREE from 'three';
import type { Tuning } from '../store/useGameStore';
import { Drivetrain } from './drivetrain';
import type { DriverInput } from './input';
import { tyreForces } from './tyre';

type R = typeof RAPIER;
const AXLE_INERTIA = 2.6; // two front wheels + driveshafts, kg·m²

export const CAR = {
  mass: 1250,
  half: { x: 0.86, y: 0.32, z: 2.05 },
  comY: -0.28,
  wheelRadius: 0.32,
  restLength: 0.34,
  wheelbase: 2.6,
  maxSteer: 0.62,
  maxBrake: 13500, // N total
  frontBrakeBias: 0.65,
  antiRoll: 9000,
};

export interface WheelState {
  local: THREE.Vector3; // suspension anchor in chassis space
  front: boolean;
  left: boolean;
  compression: number;
  contact: boolean;
  steer: number;
  spin: number; // accumulated rotation (rad)
  suspensionLength: number;
  load: number;
  locked: boolean;
  spinning: boolean;
}

export interface Assists { abs: boolean; tc: boolean; esc: boolean }

const _q = new THREE.Quaternion();
const _up = new THREE.Vector3();
const _fwd = new THREE.Vector3();
const _right = new THREE.Vector3();
const _anchor = new THREE.Vector3();
const _wf = new THREE.Vector3();
const _ws = new THREE.Vector3();
const _n = new THREE.Vector3();
const _cp = new THREE.Vector3();
const _imp = new THREE.Vector3();
const _v = new THREE.Vector3();

/** Custom raycast vehicle on a Rapier rigid body: 4 spring-damper rays + slip-based tyres. */
export class VehicleController {
  readonly body: RAPIER.RigidBody;
  readonly collider: RAPIER.Collider;
  readonly drivetrain = new Drivetrain();
  readonly wheels: WheelState[];
  steer = 0;
  speed = 0; // m/s, + forward
  private revHold = 0;
  private axleOmega = 0;
  private axleSpin = false;

  constructor(private rapier: R, private world: RAPIER.World, spawn: { x: number; z: number; yaw: number }) {
    const { half } = CAR;
    const rot = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), spawn.yaw);
    this.body = world.createRigidBody(
      rapier.RigidBodyDesc.dynamic().setTranslation(spawn.x, 0.75, spawn.z).setRotation(rot)
        .setCanSleep(false).setCcdEnabled(true).setAngularDamping(0.4).setLinearDamping(0.02),
    );
    const m = CAR.mass;
    const inertia = { x: (m / 12) * (1.3 ** 2 + 4.2 ** 2), y: (m / 12) * (1.75 ** 2 + 4.2 ** 2), z: (m / 12) * (1.75 ** 2 + 1.3 ** 2) };
    this.collider = world.createCollider(
      rapier.ColliderDesc.cuboid(half.x, half.y, half.z)
        .setMassProperties(m, { x: 0, y: CAR.comY, z: 0 }, inertia, { x: 0, y: 0, z: 0, w: 1 })
        .setFriction(0.3).setRestitution(0.05)
        .setActiveEvents(rapier.ActiveEvents.COLLISION_EVENTS),
      this.body,
    );
    // Cabin so walls are hit at roof height too.
    world.createCollider(rapier.ColliderDesc.cuboid(0.75, 0.3, 1.1).setTranslation(0, 0.55, 0.15).setDensity(0).setFriction(0.3), this.body);
    const wx = 0.78, wz = 1.3, wy = -0.12;
    this.wheels = [[-wx, -wz, true], [wx, -wz, true], [-wx, wz, false], [wx, wz, false]].map(([x, z, front]) => ({
      local: new THREE.Vector3(x as number, wy, z as number), front: front as boolean, left: (x as number) < 0,
      compression: 0, contact: false, steer: 0, spin: 0, suspensionLength: CAR.restLength, load: 0, locked: false, spinning: false,
    }));
  }

  step(dt: number, input: DriverInput, tuning: Tuning, mu: number, assists: Assists): void {
    const { body } = this;
    const t = body.translation();
    const r = body.rotation();
    _q.set(r.x, r.y, r.z, r.w);
    _up.set(0, 1, 0).applyQuaternion(_q);
    _fwd.set(0, 0, -1).applyQuaternion(_q);
    _right.set(1, 0, 0).applyQuaternion(_q);
    const lv = body.linvel();
    this.speed = lv.x * _fwd.x + lv.y * _fwd.y + lv.z * _fwd.z;
    const absSpeed = Math.abs(this.speed);

    // Steering: speed-sensitive lock.
    const lock = (CAR.maxSteer * tuning.steeringSensitivity) / (1 + absSpeed / 14);
    this.steer = -input.steer * lock; // + = left (rotation about +up)

    // Drivetrain input mapping (automatic reverse uses the brake pedal as throttle).
    const dtn = this.drivetrain;
    if (dtn.automatic) this.autoSelector(dt, input, absSpeed);
    const reversing = dtn.automatic && dtn.gear === -1;
    const throttle = reversing ? input.brake : input.throttle;
    const brake = reversing ? input.throttle : input.brake;
    const drivePerWheel = this.driveAxle(dt, throttle, input.clutch, assists.tc, mu * tuning.tireGrip);

    const massShare = CAR.mass / 4;
    const comps: number[] = [];
    for (const w of this.wheels) {
      _anchor.copy(w.local).applyQuaternion(_q).add(t as THREE.Vector3);
      const maxToi = CAR.restLength + CAR.wheelRadius;
      const ray = new this.rapier.Ray(_anchor, { x: -_up.x, y: -_up.y, z: -_up.z });
      const hit = this.world.castRayAndGetNormal(ray, maxToi, true, undefined, undefined, undefined, body);
      w.steer = w.front ? this.steer : 0;
      if (!hit) {
        w.contact = false;
        w.compression = 0;
        w.suspensionLength = CAR.restLength;
        w.load = 0;
        w.spin += (this.speed / CAR.wheelRadius) * dt * (w.front ? 1 : 0.98);
        comps.push(0);
        continue;
      }
      const dist = hit.timeOfImpact;
      const len = Math.max(0, dist - CAR.wheelRadius);
      const comp = CAR.restLength - len;
      const compVel = (comp - w.compression) / dt;
      w.compression = comp;
      w.suspensionLength = len;
      w.contact = true;
      comps.push(comp);
      let fs = tuning.suspensionStiffness * comp + tuning.suspensionDamping * compVel;
      if (comp > CAR.restLength * 0.85) fs += (comp - CAR.restLength * 0.85) * 400000; // bump stop
      fs = Math.max(0, fs);
      w.load = fs;

      _n.set(hit.normal.x, hit.normal.y, hit.normal.z);
      _cp.copy(_anchor).addScaledVector(_up, -dist);
      // Wheel heading: chassis forward rotated by steer angle, projected onto the contact plane.
      _wf.copy(_fwd).applyAxisAngle(_up, w.steer);
      _wf.addScaledVector(_n, -_wf.dot(_n)).normalize();
      _ws.crossVectors(_wf, _n).normalize();
      const pv = body.velocityAtPoint(_cp);
      _v.set(pv.x, pv.y, pv.z);
      const vLong = _v.dot(_wf);
      const vLat = _v.dot(_ws);
      const brakeShare = w.front ? CAR.frontBrakeBias / 2 : (1 - CAR.frontBrakeBias) / 2;
      const tyre = tyreForces({
        load: fs, vLong, vLat, mu: mu * tuning.tireGrip, drive: w.front ? drivePerWheel : 0,
        brake: brake * CAR.maxBrake * brakeShare, handbrake: input.handbrake && !w.front,
        abs: assists.abs, tc: assists.tc, massShare, dt,
      });
      w.locked = tyre.locked;
      const spinning = tyre.spinning || (w.front && this.axleSpin);
      w.spinning = spinning;
      w.spin += tyre.locked ? 0 : (spinning && w.front && this.axleSpin ? this.axleOmega : vLong / CAR.wheelRadius) * dt;

      // Apply suspension along chassis up; tyre forces at a point raised toward the CoM to tame roll.
      _imp.copy(_up).multiplyScalar(fs * dt);
      body.applyImpulseAtPoint(_imp, _cp, true);
      _imp.copy(_wf).multiplyScalar(tyre.fx * dt).addScaledVector(_ws, tyre.fy * dt);
      _cp.addScaledVector(_up, 0.22);
      body.applyImpulseAtPoint(_imp, _cp, true);
    }
    this.antiRoll(comps, dt);
    this.aero(dt);
    if (assists.esc) this.stability(dt);
  }

  /**
   * Driven (front) axle: locked to road speed while the tyres grip; becomes a free,
   * light inertia when drive torque exceeds grip (wheelspin), so the engine isn't dragged down.
   */
  private driveAxle(dt: number, throttle: number, clutch: number, tc: boolean, mu: number): number {
    const r = CAR.wheelRadius;
    const ground = this.speed / r;
    const grip = mu * (this.wheels[0].load + this.wheels[1].load);
    if (!this.axleSpin) this.axleOmega = ground;
    const inertia = this.axleSpin ? AXLE_INERTIA : CAR.mass * r * r;
    const torque = this.drivetrain.step(dt, { throttle, clutchPedal: clutch, wheelOmega: this.axleOmega, carInertia: inertia });
    if (tc || grip <= 0) { this.axleSpin = false; return torque / r / 2; }
    if (!this.axleSpin && Math.abs(torque) / r > grip * 1.05) this.axleSpin = true;
    if (!this.axleSpin) return torque / r / 2;
    // Slip-ratio friction: linear up to the peak (solved implicitly), then tapering to 80 %.
    const slipScale = 0.1 * Math.max(Math.abs(this.speed), 2);
    const kk = (grip * r * r) / (AXLE_INERTIA * slipScale);
    let w = (this.axleOmega + (dt * torque) / AXLE_INERTIA + dt * kk * ground) / (1 + dt * kk);
    let slipV = (w - ground) * r;
    let f = (grip * slipV) / slipScale;
    if (Math.abs(slipV) > slipScale) {
      f = Math.sign(slipV) * grip * Math.max(0.8, 1 - (Math.abs(slipV) / slipScale - 1) * 0.05);
      w = this.axleOmega + (dt * (torque - f * r)) / AXLE_INERTIA;
      slipV = (w - ground) * r;
    }
    this.axleOmega = w;
    if (Math.abs(slipV) < slipScale * 0.5 && Math.abs(torque) / r < grip * 0.95) this.axleSpin = false;
    return f / 2;
  }

  /** Automatic selector: hold brake at a standstill for R; throttle selects D. */
  private autoSelector(dt: number, input: DriverInput, absSpeed: number): void {
    const dtn = this.drivetrain;
    const slow = absSpeed < 0.6;
    this.revHold = dtn.gear >= 0 && slow && input.brake > 0.5 && input.throttle < 0.05 ? this.revHold + dt : 0;
    if (this.revHold > 0.4) { dtn.gear = -1; this.revHold = 0; }
    if (dtn.gear === -1 && slow && input.throttle > 0.3) dtn.gear = 1;
    if (dtn.gear === 0 && input.throttle > 0.05) dtn.gear = 1;
  }

  private antiRoll(comps: number[], dt: number): void {
    for (const [l, r] of [[0, 1], [2, 3]]) {
      const wl = this.wheels[l], wr = this.wheels[r];
      if (!wl.contact || !wr.contact) continue;
      const f = (comps[l] - comps[r]) * CAR.antiRoll * dt;
      for (const [w, s] of [[wl, 1], [wr, -1]] as const) {
        _anchor.copy(w.local).applyQuaternion(_q).add(this.body.translation() as THREE.Vector3);
        this.body.applyImpulseAtPoint(_imp.copy(_up).multiplyScalar(f * s), _anchor, true);
      }
    }
  }

  private aero(dt: number): void {
    const v = this.body.linvel();
    const sp = Math.hypot(v.x, v.y, v.z);
    const k = 0.42 * sp * dt; // ½ρCdA ≈ 0.42
    this.body.applyImpulse({ x: -v.x * k, y: -v.y * k, z: -v.z * k }, true);
  }

  /** ESC: damp yaw rate toward what the steering angle asks for. */
  private stability(dt: number): void {
    const av = this.body.angvel();
    const yawRate = av.x * _up.x + av.y * _up.y + av.z * _up.z;
    const target = (this.speed * Math.tan(this.steer)) / CAR.wheelbase;
    const err = yawRate - target;
    if (Math.abs(err) < 0.08 || Math.abs(this.speed) < 3) return;
    const k = -err * 2600 * dt;
    this.body.applyTorqueImpulse({ x: _up.x * k, y: _up.y * k, z: _up.z * k }, true);
  }

  /** Teleport onto a road: position, heading, zeroed motion, engine reset. */
  place(x: number, z: number, yaw: number): void {
    const q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), yaw);
    this.body.setTranslation({ x, y: 0.75, z }, true);
    this.body.setRotation(q, true);
    this.body.setLinvel({ x: 0, y: 0, z: 0 }, true);
    this.body.setAngvel({ x: 0, y: 0, z: 0 }, true);
    for (const w of this.wheels) w.compression = 0;
    this.drivetrain.reset();
  }
}
