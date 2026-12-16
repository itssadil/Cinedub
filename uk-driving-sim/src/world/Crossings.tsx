import { useFrame } from '@react-three/fiber';
import { useMemo } from 'react';
import * as THREE from 'three';
import type { CrossingData } from '../types/map';

const poleGeo = new THREE.CylinderGeometry(0.05, 0.05, 2.6, 8);
const globeGeo = new THREE.SphereGeometry(0.17, 16, 12);

function stripedPoleTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 8; c.height = 64;
  const ctx = c.getContext('2d')!;
  for (let i = 0; i < 8; i++) { ctx.fillStyle = i % 2 ? '#111' : '#f2f2f2'; ctx.fillRect(0, i * 8, 8, 8); }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** Belisha beacons (flashing amber globes on black/white poles) at both kerbs of each zebra. */
export function Crossings({ crossings }: { crossings: CrossingData[] }) {
  const zebras = crossings.filter((c) => c.zebra);
  const poleMat = useMemo(() => new THREE.MeshStandardMaterial({ map: stripedPoleTexture() }), []);
  const globeMat = useMemo(() => new THREE.MeshStandardMaterial({ color: '#ffb300', emissive: '#ff9800', emissiveIntensity: 2, toneMapped: false }), []);
  useFrame(({ clock }) => {
    globeMat.emissiveIntensity = Math.sin(clock.elapsedTime * Math.PI * 1.1) > 0 ? 2.2 : 0.05;
  });
  return (
    <group>
      {zebras.flatMap((c) => [1, -1].map((side) => {
        const rx = -c.dir[1], rz = c.dir[0];
        const off = c.width / 2 + 0.7;
        return (
          <group key={`${c.id}${side}`} position={[c.pos[0] + rx * off * side, 0, c.pos[1] + rz * off * side]}>
            <mesh geometry={poleGeo} material={poleMat} position={[0, 1.3, 0]} castShadow />
            <mesh geometry={globeGeo} material={globeMat} position={[0, 2.75, 0]} />
          </group>
        );
      }))}
    </group>
  );
}
