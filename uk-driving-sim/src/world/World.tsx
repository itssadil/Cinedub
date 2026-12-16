import { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import { useGameStore } from '../store/useGameStore';
import type { WorldData } from './buildWorld';
import { Crossings } from './Crossings';
import { KERB_H } from './roadGeometry';
import { createTextures } from './textures';
import { TrafficLights } from './TrafficLights';

/** Static UK town: tarmac, kerbs, markings, roundabout islands, buildings, signals, beacons. */
export function World({ data }: { data: WorldData }) {
  const weather = useGameStore((s) => s.weather);
  const tex = useMemo(() => createTextures(), []);
  const mats = useMemo(() => {
    const pave = tex.pavement.clone();
    pave.repeat.set(data.size / 3, data.size / 3);
    const grass = tex.grass.clone();
    grass.repeat.set(600, 600);
    return {
      tarmac: new THREE.MeshStandardMaterial({ map: tex.tarmac, roughness: 0.92, metalness: 0 }),
      kerb: new THREE.MeshStandardMaterial({ color: '#b9b6ae', roughness: 0.85, side: THREE.DoubleSide }),
      white: new THREE.MeshStandardMaterial({ color: '#f2f2ee', roughness: 0.7, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 }),
      yellow: new THREE.MeshStandardMaterial({ color: '#f2c200', roughness: 0.7, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 }),
      pavement: new THREE.MeshStandardMaterial({ map: pave, roughness: 0.95, polygonOffset: true, polygonOffsetFactor: 2, polygonOffsetUnits: 4 }),
      grass: new THREE.MeshStandardMaterial({ map: grass, roughness: 1 }),
      island: new THREE.MeshStandardMaterial({ map: tex.grass, color: '#7fb069', roughness: 1 }),
      brick: new THREE.MeshStandardMaterial({ map: tex.brick, vertexColors: true, roughness: 0.9 }),
      render: new THREE.MeshStandardMaterial({ map: tex.render, vertexColors: true, roughness: 0.85 }),
      stone: new THREE.MeshStandardMaterial({ map: tex.stone, vertexColors: true, roughness: 0.9 }),
      slate: new THREE.MeshStandardMaterial({ map: tex.slate, vertexColors: true, roughness: 0.7, side: THREE.DoubleSide }),
      flat: new THREE.MeshStandardMaterial({ map: tex.flatRoof, vertexColors: true, roughness: 0.95 }),
    };
  }, [tex, data.size]);

  useEffect(() => {
    // Wet tarmac: darker and glossier in UK rain.
    const wet = weather === 'rain';
    mats.tarmac.roughness = wet ? 0.45 : 0.92;
    mats.tarmac.metalness = wet ? 0.05 : 0;
    mats.tarmac.color.set(wet ? '#c4c4c4' : '#ffffff');
  }, [weather, mats]);

  const { roads, markings, buildings } = data;
  return (
    <group>
      <mesh rotation-x={-Math.PI / 2} position={[0, -0.3, 0]} material={mats.grass} receiveShadow>
        <planeGeometry args={[4000, 4000]} />
      </mesh>
      <mesh rotation-x={-Math.PI / 2} position={[0, -0.02, 0]} material={mats.pavement} receiveShadow>
        <planeGeometry args={[data.size + 60, data.size + 60]} />
      </mesh>
      <mesh geometry={roads.tarmac} material={mats.tarmac} receiveShadow />
      <mesh geometry={roads.kerbs} material={mats.kerb} receiveShadow />
      <mesh geometry={markings.white} material={mats.white} receiveShadow />
      <mesh geometry={markings.yellow} material={mats.yellow} receiveShadow />
      {roads.islands.map((isl, i) => (
        <mesh key={i} position={[isl.x, KERB_H + 0.02, isl.z]} rotation-x={-Math.PI / 2} material={mats.island} receiveShadow>
          <circleGeometry args={[isl.r, 40]} />
        </mesh>
      ))}
      {roads.islands.map((isl, i) => (
        <mesh key={`k${i}`} position={[isl.x, KERB_H / 2, isl.z]} material={mats.kerb}>
          <cylinderGeometry args={[isl.r + 0.25, isl.r + 0.25, KERB_H + 0.04, 40, 1, true]} />
        </mesh>
      ))}
      <mesh geometry={buildings.walls.brick} material={mats.brick} castShadow receiveShadow />
      <mesh geometry={buildings.walls.render} material={mats.render} castShadow receiveShadow />
      <mesh geometry={buildings.walls.stone} material={mats.stone} castShadow receiveShadow />
      <mesh geometry={buildings.slate} material={mats.slate} castShadow receiveShadow />
      <mesh geometry={buildings.flat} material={mats.flat} castShadow receiveShadow />
      <TrafficLights system={data.signals} />
      <Crossings crossings={data.roadsFile.crossings} />
    </group>
  );
}
