import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useGameStore } from '../store/useGameStore';

const RAIN_COUNT = 5000;
const RAIN_BOX = 60;

/** Sky, sun, fog and (in UK rain mode) falling rain that follows the camera. */
export function Atmosphere() {
  const weather = useGameStore((s) => s.weather);
  const rain = weather === 'rain';
  const { scene, camera } = useThree();
  const sun = useRef<THREE.DirectionalLight>(null);
  const rainRef = useRef<THREE.LineSegments>(null);

  useEffect(() => {
    scene.background = new THREE.Color(rain ? '#8a9199' : '#a9cbe8');
    scene.fog = rain ? new THREE.FogExp2('#8a9199', 0.018) : new THREE.Fog('#bcd3e6', 180, 650);
  }, [rain, scene]);

  const rainGeo = useMemo(() => {
    const pos = new Float32Array(RAIN_COUNT * 6);
    for (let i = 0; i < RAIN_COUNT; i++) {
      const x = (Math.random() - 0.5) * RAIN_BOX, y = Math.random() * 30, z = (Math.random() - 0.5) * RAIN_BOX;
      pos.set([x, y, z, x + 0.03, y - 0.45, z], i * 6);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    return g;
  }, []);

  useFrame((_, dt) => {
    const s = sun.current;
    if (s) {
      // Keep the shadow camera centred on the player.
      s.position.set(camera.position.x + 60, 120, camera.position.z + 40);
      s.target.position.set(camera.position.x, 0, camera.position.z);
      s.target.updateMatrixWorld();
    }
    const r = rainRef.current;
    if (!r || !rain) return;
    r.position.set(Math.round(camera.position.x), 0, Math.round(camera.position.z));
    const pos = rainGeo.getAttribute('position') as THREE.BufferAttribute;
    const a = pos.array as Float32Array;
    const fall = 22 * Math.min(dt, 0.05);
    for (let i = 0; i < a.length; i += 6) {
      a[i + 1] -= fall;
      a[i + 4] -= fall;
      if (a[i + 4] < 0) { a[i + 1] += 30; a[i + 4] += 30; }
    }
    pos.needsUpdate = true;
  });

  return (
    <>
      <hemisphereLight args={[rain ? '#b8c0c8' : '#dcecff', '#5a5040', rain ? 0.9 : 1.1]} />
      <directionalLight
        ref={sun}
        intensity={rain ? 0.6 : 2.4}
        color={rain ? '#d8dde2' : '#fff3df'}
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-camera-left={-90}
        shadow-camera-right={90}
        shadow-camera-top={90}
        shadow-camera-bottom={-90}
        shadow-camera-far={300}
        shadow-bias={-0.0004}
      />
      {rain && (
        <lineSegments ref={rainRef} geometry={rainGeo} frustumCulled={false}>
          <lineBasicMaterial color="#c9d4df" transparent opacity={0.45} />
        </lineSegments>
      )}
    </>
  );
}
