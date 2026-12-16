import { forwardRef, useImperativeHandle, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { CAR, type WheelState } from '../physics/VehicleController';
import { useGameStore } from '../store/useGameStore';

export interface CarModelHandle {
  root: THREE.Group;
  /** Sync wheel meshes (steer, spin, suspension travel) from physics state. */
  syncWheels: (wheels: WheelState[]) => void;
  setBrakeLights: (on: boolean, reversing: boolean) => void;
}

function lPlateTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, 64, 64);
  ctx.fillStyle = '#d10000';
  ctx.fillRect(18, 10, 10, 44);
  ctx.fillRect(18, 44, 30, 10);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** A small UK hatchback (right-hand drive) with L-plates in Learner mode. */
export const CarModel = forwardRef<CarModelHandle>(function CarModel(_, ref) {
  const mode = useGameStore((s) => s.mode);
  const root = useRef<THREE.Group>(null!);
  const wheelRefs = useRef<THREE.Group[]>([]);
  const spinRefs = useRef<THREE.Group[]>([]);
  const mats = useMemo(() => ({
    paint: new THREE.MeshPhysicalMaterial({ color: '#1d4f91', metalness: 0.5, roughness: 0.35, clearcoat: 1 }),
    glass: new THREE.MeshPhysicalMaterial({ color: '#1a2633', metalness: 0.2, roughness: 0.05, transparent: true, opacity: 0.75 }),
    tyre: new THREE.MeshStandardMaterial({ color: '#151515', roughness: 0.9 }),
    rim: new THREE.MeshStandardMaterial({ color: '#c8ccd2', metalness: 0.8, roughness: 0.3 }),
    trim: new THREE.MeshStandardMaterial({ color: '#202020', roughness: 0.6 }),
    head: new THREE.MeshStandardMaterial({ color: '#fff', emissive: '#fff6d8', emissiveIntensity: 0.6 }),
    tail: new THREE.MeshStandardMaterial({ color: '#600', emissive: '#ff0000', emissiveIntensity: 0.3 }),
    reverse: new THREE.MeshStandardMaterial({ color: '#ddd', emissive: '#ffffff', emissiveIntensity: 0 }),
    lplate: new THREE.MeshBasicMaterial({ map: lPlateTexture() }),
    plateF: new THREE.MeshStandardMaterial({ color: '#f5f5f5' }),
    plateR: new THREE.MeshStandardMaterial({ color: '#f7c600' }),
  }), []);

  useImperativeHandle(ref, () => ({
    root: root.current,
    syncWheels(wheels) {
      wheels.forEach((w, i) => {
        const g = wheelRefs.current[i];
        const s = spinRefs.current[i];
        if (!g || !s) return;
        g.position.set(w.local.x, w.local.y - w.suspensionLength, w.local.z);
        g.rotation.y = w.steer;
        s.rotation.x = -w.spin;
      });
    },
    setBrakeLights(on, reversing) {
      mats.tail.emissiveIntensity = on ? 2.5 : 0.3;
      mats.reverse.emissiveIntensity = reversing ? 2 : 0;
    },
  }), [mats]);

  const r = CAR.wheelRadius;
  const bodyY = -0.05; // visual offset of shell relative to the chassis collider centre
  return (
    <group ref={root}>
      <group position={[0, bodyY, 0]}>
        <mesh material={mats.paint} position={[0, 0, 0]} castShadow>
          <boxGeometry args={[1.74, 0.55, 4.0]} />
        </mesh>
        <mesh material={mats.paint} position={[0, 0.5, 0.25]} castShadow>
          <boxGeometry args={[1.56, 0.5, 2.1]} />
        </mesh>
        <mesh material={mats.glass} position={[0, 0.52, 0.25]}>
          <boxGeometry args={[1.6, 0.4, 2.0]} />
        </mesh>
        <mesh material={mats.trim} position={[0, -0.2, 0]}>
          <boxGeometry args={[1.78, 0.14, 4.06]} />
        </mesh>
        {[-0.6, 0.6].map((x) => (
          <group key={x}>
            <mesh material={mats.head} position={[x, 0.08, -2.005]}><boxGeometry args={[0.38, 0.14, 0.02]} /></mesh>
            <mesh material={mats.tail} position={[x, 0.1, 2.005]}><boxGeometry args={[0.36, 0.16, 0.02]} /></mesh>
            <mesh material={mats.reverse} position={[x * 0.55, -0.05, 2.006]}><boxGeometry args={[0.12, 0.06, 0.02]} /></mesh>
          </group>
        ))}
        {/* UK plates: white front, yellow rear */}
        <mesh material={mats.plateF} position={[0, -0.12, -2.02]}><boxGeometry args={[0.52, 0.11, 0.02]} /></mesh>
        <mesh material={mats.plateR} position={[0, -0.12, 2.02]}><boxGeometry args={[0.52, 0.11, 0.02]} /></mesh>
        {mode === 'learner' && (
          <>
            <mesh material={mats.lplate} position={[0.45, 0.05, -2.03]}><planeGeometry args={[0.18, 0.18]} /></mesh>
            <mesh material={mats.lplate} position={[-0.45, 0.05, 2.03]} rotation-y={Math.PI}><planeGeometry args={[0.18, 0.18]} /></mesh>
          </>
        )}
      </group>
      {[0, 1, 2, 3].map((i) => (
        <group key={i} ref={(g) => { if (g) wheelRefs.current[i] = g; }}>
          <group ref={(g) => { if (g) spinRefs.current[i] = g; }}>
            <mesh material={mats.tyre} rotation-z={Math.PI / 2} castShadow>
              <cylinderGeometry args={[r, r, 0.22, 24]} />
            </mesh>
            <mesh material={mats.rim} rotation-z={Math.PI / 2}>
              <cylinderGeometry args={[r * 0.62, r * 0.62, 0.235, 10]} />
            </mesh>
          </group>
        </group>
      ))}
    </group>
  );
});
