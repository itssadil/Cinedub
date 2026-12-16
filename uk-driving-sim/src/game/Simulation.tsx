import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { drainActions, readInput, type Action } from '../physics/input';
import { createPhysicsWorld, FIXED_DT } from '../physics/physicsWorld';
import { VehicleController } from '../physics/VehicleController';
import { useGameStore } from '../store/useGameStore';
import type { WorldData } from '../world/buildWorld';
import { updateCamera } from './cameraRig';
import { CarModel, type CarModelHandle } from './CarModel';
import { DestinationMarker } from './DestinationMarker';
import { DvsaMonitor } from './dvsa';
import { Navigator } from './navigation';
import { initialSpawn, poseOnRoad } from './spawn';
import { telemetry } from './telemetry';

const MAX_STEPS = 5;
const _fwd = new THREE.Vector3();

/**
 * The single game loop: fixed 60 Hz Rapier stepping inside useFrame with an accumulator,
 * interpolated chassis visuals, DVSA checks, navigation and telemetry. No React state per frame.
 */
export function Simulation({ data }: { data: WorldData }) {
  const sim = useMemo(() => {
    const phys = createPhysicsWorld(data);
    const spawn = initialSpawn(data.net);
    const car = new VehicleController(phys.rapier, phys.world, spawn);
    const nav = new Navigator(data.net);
    nav.pickDestination(spawn.x, spawn.z);
    return { phys, car, nav, dvsa: new DvsaMonitor(data.net, data.roads.zones, data.signals) };
  }, [data]);

  useEffect(() => {
    if (import.meta.env.DEV && window.__sim) window.__sim.debug = { car: sim.car, signals: data.signals, nav: sim.nav };
  }, [sim, data]);

  const model = useRef<CarModelHandle>(null);
  const marker = useRef<THREE.Group>(null);
  const loop = useRef({ acc: 0, navT: 0, lastInstr: '', lastDist: -1, wasStalled: false });
  const prevPos = useMemo(() => new THREE.Vector3(), []);
  const prevQuat = useMemo(() => new THREE.Quaternion(), []);
  const curPos = useMemo(() => new THREE.Vector3(), []);
  const curQuat = useMemo(() => new THREE.Quaternion(), []);

  const handleAction = (a: Action, clutch: number) => {
    const store = useGameStore.getState();
    const { car } = sim;
    const dt = car.drivetrain;
    let msg: string | null = null;
    if (a === 'shiftUp' || a === 'shiftDown') {
      if (dt.automatic) msg = 'Automatic gearbox in Learner mode — switch to Pro (M) for manual';
      else msg = dt.shift(a === 'shiftUp' ? 1 : -1, clutch);
    } else if (a === 'ignition') msg = dt.ignition(clutch);
    else if (a === 'reset') {
      const t = car.body.translation();
      const pose = poseOnRoad(data.net, t.x, t.z, -Math.sin(telemetry.heading), -Math.cos(telemetry.heading));
      if (pose) { car.place(pose.x, pose.z, pose.yaw); msg = 'Car reset to the nearest road'; }
    } else if (a === 'toggleMode') store.toggleMode();
    else if (a === 'toggleWeather') store.toggleWeather();
    else if (a === 'camera') store.toggleCamera();
    if (msg) store.notify(msg);
  };

  useFrame((state, delta) => {
    const { car, phys, nav, dvsa } = sim;
    const L = loop.current;
    const store = useGameStore.getState();
    const learner = store.mode === 'learner';
    if (car.drivetrain.automatic !== learner) car.drivetrain.setAutomatic(learner);
    const mu = store.weather === 'rain' ? 0.7 : 1;
    const assists = { abs: learner, tc: learner, esc: learner };

    L.acc = Math.min(L.acc + delta, FIXED_DT * MAX_STEPS);
    while (L.acc >= FIXED_DT) {
      L.acc -= FIXED_DT;
      const input = readInput(FIXED_DT);
      for (const a of drainActions()) handleAction(a, input.clutch);
      const t = car.body.translation();
      const r = car.body.rotation();
      prevPos.set(t.x, t.y, t.z);
      prevQuat.set(r.x, r.y, r.z, r.w);

      car.step(FIXED_DT, input, store.tuning, mu, assists);
      phys.world.step(phys.events);
      phys.events.drainCollisionEvents((h1, h2, started) => {
        if (started && (phys.buildingHandles.has(h1) || phys.buildingHandles.has(h2))) dvsa.collision(learner);
      });
      data.signals.update(FIXED_DT);

      const p = car.body.translation();
      const q = car.body.rotation();
      _fwd.set(0, 0, -1).applyQuaternion(curQuat.set(q.x, q.y, q.z, q.w));
      const hl = Math.hypot(_fwd.x, _fwd.z) || 1;
      dvsa.update(FIXED_DT, { x: p.x, z: p.z, hx: _fwd.x / hl, hz: _fwd.z / hl, speedMs: car.speed }, learner);
      telemetry.throttle = input.throttle;
      telemetry.brake = input.brake;
      telemetry.clutch = input.clutch;
      const rev = car.drivetrain.gear === -1;
      const braking = car.drivetrain.automatic && rev ? input.throttle > 0.05 : input.brake > 0.05;
      model.current?.setBrakeLights(braking, rev);
      if (p.y < -10) handleAction('reset', 1);
    }

    // Interpolate chassis between the last two physics states.
    const t = car.body.translation();
    const r = car.body.rotation();
    curPos.set(t.x, t.y, t.z);
    curQuat.set(r.x, r.y, r.z, r.w);
    const alpha = L.acc / FIXED_DT;
    const root = model.current?.root;
    if (root) {
      root.position.lerpVectors(prevPos, curPos, alpha);
      root.quaternion.slerpQuaternions(prevQuat, curQuat, alpha);
      model.current!.syncWheels(car.wheels);
      updateCamera(state.camera, root.position, root.quaternion, store.camera, delta);
    }

    // Telemetry (mutable, read by HUD rAF).
    const fwd = _fwd.set(0, 0, -1).applyQuaternion(curQuat);
    telemetry.speedMph = Math.abs(car.speed) * 2.23694;
    telemetry.rpm = car.drivetrain.rpm;
    telemetry.gear = car.drivetrain.label;
    telemetry.stalled = car.drivetrain.isStalled;
    telemetry.x = t.x;
    telemetry.z = t.z;
    telemetry.heading = Math.atan2(-fwd.x, -fwd.z);
    if (telemetry.stalled && !L.wasStalled) store.notify('Stalled! Press clutch (C) then I to restart');
    L.wasStalled = telemetry.stalled;

    // Navigation: re-route at 2 Hz, arrow every frame.
    L.navT -= delta;
    if (L.navT <= 0 && nav.destination != null) {
      L.navT = 0.5;
      const dest = nav.pos(nav.destination);
      if (Math.hypot(dest[0] - t.x, dest[1] - t.z) < 14) {
        store.arrived();
        nav.pickDestination(t.x, t.z);
      }
      if (nav.route(t.x, t.z, fwd.x, fwd.z)) {
        const ins = nav.instruction(t.x, t.z);
        const d = Math.round(ins.distance / 10) * 10;
        if (ins.text !== L.lastInstr || d !== L.lastDist) {
          L.lastInstr = ins.text;
          L.lastDist = d;
          store.setNav(ins.text, d);
        }
      }
      const md = nav.pos(nav.destination);
      marker.current?.position.set(md[0], 0, md[1]);
    }
    const [lx, lz] = nav.lookahead(t.x, t.z);
    const target = Math.atan2(-(lx - t.x), -(lz - t.z));
    let rel = telemetry.heading - target;
    while (rel > Math.PI) rel -= 2 * Math.PI;
    while (rel < -Math.PI) rel += 2 * Math.PI;
    telemetry.navBearing = rel;
    if (nav.destination != null) {
      const d = nav.pos(nav.destination);
      telemetry.navDistance = Math.hypot(d[0] - t.x, d[1] - t.z);
    }
  });

  return (
    <>
      <CarModel ref={model} />
      <DestinationMarker ref={marker} />
    </>
  );
}
