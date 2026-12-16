import { useFrame } from '@react-three/fiber';
import { useMemo, useRef } from 'react';
import * as THREE from 'three';
import type { LightState, TrafficSignalSystem } from './trafficSignals';

const LAMP_ON: Record<'r' | 'a' | 'g', THREE.Color> = {
  r: new THREE.Color('#ff2a1a'), a: new THREE.Color('#ffaa00'), g: new THREE.Color('#2bff6a'),
};
const OFF = new THREE.Color('#111111');
const lit = (s: LightState) => ({ r: s === 'red' || s === 'redAmber', a: s === 'amber' || s === 'redAmber', g: s === 'green' });

const poleGeo = new THREE.CylinderGeometry(0.06, 0.07, 3.2, 8);
const headGeo = new THREE.BoxGeometry(0.36, 1.0, 0.22);
const backGeo = new THREE.BoxGeometry(0.6, 1.25, 0.03);
const lampGeo = new THREE.CircleGeometry(0.11, 16);
const poleMat = new THREE.MeshStandardMaterial({ color: '#2b2b2b', roughness: 0.6 });
const headMat = new THREE.MeshStandardMaterial({ color: '#151515', roughness: 0.5 });
const backMat = new THREE.MeshStandardMaterial({ color: '#111', roughness: 0.8 });

/** Pole-mounted 3-aspect UK signal heads with a black/white backboard, one per stop line. */
export function TrafficLights({ system }: { system: TrafficSignalSystem }) {
  const lamps = useMemo(
    () => system.heads.map(() => (['r', 'a', 'g'] as const).map((k) => new THREE.MeshStandardMaterial({ color: '#222', emissive: k === 'r' ? LAMP_ON.r : OFF, emissiveIntensity: 2.5, toneMapped: false }))),
    [system],
  );
  const last = useRef<LightState[]>([]);

  useFrame(() => {
    system.heads.forEach((h, i) => {
      if (last.current[i] === h.state) return;
      last.current[i] = h.state;
      const on = lit(h.state);
      (['r', 'a', 'g'] as const).forEach((k, j) => lamps[i][j].emissive.copy(on[k] ? LAMP_ON[k] : OFF));
    });
  });

  return (
    <group>
      {system.heads.map((h, i) => {
        const yaw = Math.atan2(-h.stop.dx, -h.stop.dz); // face oncoming traffic
        return (
          <group key={i} position={[h.stop.poleX, 0, h.stop.poleZ]} rotation={[0, yaw, 0]}>
            <mesh geometry={poleGeo} material={poleMat} position={[0, 1.6, 0]} castShadow />
            <group position={[0, 2.9, 0.1]}>
              <mesh geometry={backGeo} material={backMat} position={[0, 0, -0.12]} />
              <mesh geometry={headGeo} material={headMat} castShadow />
              {lamps[i].map((m, j) => (
                <mesh key={j} geometry={lampGeo} material={m} position={[0, 0.3 - j * 0.3, 0.115]} />
              ))}
            </group>
          </group>
        );
      })}
    </group>
  );
}
