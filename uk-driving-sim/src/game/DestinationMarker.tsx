import { useFrame } from '@react-three/fiber';
import { forwardRef, useMemo, useRef } from 'react';
import * as THREE from 'three';

/** Glowing pillar + ground ring marking the navigation destination. */
export const DestinationMarker = forwardRef<THREE.Group>(function DestinationMarker(_, ref) {
  const ring = useRef<THREE.Mesh>(null);
  const mats = useMemo(() => ({
    beam: new THREE.MeshBasicMaterial({ color: '#35e07a', transparent: true, opacity: 0.28, depthWrite: false }),
    ring: new THREE.MeshBasicMaterial({ color: '#35e07a', transparent: true, opacity: 0.7, side: THREE.DoubleSide }),
  }), []);
  useFrame(({ clock }) => {
    if (ring.current) ring.current.scale.setScalar(1 + 0.15 * Math.sin(clock.elapsedTime * 3));
  });
  return (
    <group ref={ref}>
      <mesh material={mats.beam} position={[0, 15, 0]}>
        <cylinderGeometry args={[1.2, 1.2, 30, 20, 1, true]} />
      </mesh>
      <mesh ref={ring} material={mats.ring} rotation-x={-Math.PI / 2} position={[0, 0.05, 0]}>
        <ringGeometry args={[3, 3.6, 40]} />
      </mesh>
    </group>
  );
});
