import { Canvas } from '@react-three/fiber';
import { useEffect, useState } from 'react';
import * as THREE from 'three';
import { Atmosphere } from './game/Atmosphere';
import { Simulation } from './game/Simulation';
import { attachInput } from './physics/input';
import { initRapier } from './physics/physicsWorld';
import { useGameStore } from './store/useGameStore';
import { HUD } from './ui/HUD';
import { buildWorld, type WorldData } from './world/buildWorld';
import { loadMap } from './world/loadMap';
import { World } from './world/World';

export function App() {
  const [data, setData] = useState<WorldData | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => attachInput(), []);
  useEffect(() => {
    let cancelled = false;
    Promise.all([loadMap(), initRapier()])
      .then(([map]) => {
        if (cancelled) return;
        const world = buildWorld(map.roads, map.buildings);
        const m = map.roads.meta;
        useGameStore.getState().setMapSource(`${m.name} · ${m.source === 'overpass' ? '© OpenStreetMap contributors' : 'offline sample'}`);
        setData(world);
      })
      .catch((e: unknown) => setError(e instanceof Error ? e.message : String(e)));
    return () => { cancelled = true; };
  }, []);

  if (typeof WebAssembly === 'undefined') {
    return (
      <div className="loading error">
        This simulator needs WebAssembly for its physics engine, but this browser has it turned off.
        <br />
        Use a current desktop or mobile browser. On iPhone/iPad, Lockdown Mode disables WebAssembly:
        exclude this site under Settings → Privacy &amp; Security → Lockdown Mode → Configure Web Browsing.
      </div>
    );
  }
  if (error) return <div className="loading error">Failed to start: {error}</div>;
  if (!data) return <div className="loading">Loading Bristol…</div>;

  return (
    <>
      <Canvas
        shadows
        dpr={[1, 1.75]}
        camera={{ fov: 62, near: 0.25, far: 1500, position: [0, 5, 10] }}
        gl={{ antialias: true, toneMapping: THREE.ACESFilmicToneMapping }}
        onCreated={(state) => { if (import.meta.env.DEV && window.__sim) window.__sim.three = state; }}
      >
        <Atmosphere />
        <World data={data} />
        <Simulation data={data} />
      </Canvas>
      <HUD />
    </>
  );
}
