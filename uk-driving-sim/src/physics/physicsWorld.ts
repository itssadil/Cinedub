import RAPIER from '@dimforge/rapier3d-compat';
import type { WorldData } from '../world/buildWorld';
import { KERB_H } from '../world/roadGeometry';

let ready: Promise<void> | null = null;
/** Load the Rapier WASM module once. */
export function initRapier(): Promise<void> {
  ready ??= RAPIER.init();
  return ready;
}

export interface PhysicsWorld {
  rapier: typeof RAPIER;
  world: RAPIER.World;
  /** Collider handles of building walls (for collision faults). */
  buildingHandles: Set<number>;
  events: RAPIER.EventQueue;
}

export const FIXED_DT = 1 / 60;

/** Static colliders: ground slab, road + kerb trimesh, roundabout islands, building wall boxes. */
export function createPhysicsWorld(data: WorldData): PhysicsWorld {
  const world = new RAPIER.World({ x: 0, y: -9.81, z: 0 });
  world.timestep = FIXED_DT;
  const fixed = world.createRigidBody(RAPIER.RigidBodyDesc.fixed());

  // Pavement/ground slab just below the tarmac, extending beyond the map.
  const g = data.size / 2 + 400;
  world.createCollider(RAPIER.ColliderDesc.cuboid(g, 1, g).setTranslation(0, -1.01, 0).setFriction(0.9), fixed);

  const { vertices, indices } = data.roads.collider;
  world.createCollider(RAPIER.ColliderDesc.trimesh(vertices, indices).setFriction(1), fixed);

  for (const isl of data.roads.islands) {
    world.createCollider(RAPIER.ColliderDesc.cylinder(KERB_H / 2 + 0.01, isl.r).setTranslation(isl.x, KERB_H / 2 + 0.01, isl.z), fixed);
  }

  const buildingHandles = new Set<number>();
  for (const b of data.buildings.boxes) {
    const half = b.rotY / 2;
    const c = world.createCollider(
      RAPIER.ColliderDesc.cuboid(b.hx, b.hy, b.hz)
        .setTranslation(b.x, b.y, b.z)
        .setRotation({ x: 0, y: Math.sin(half), z: 0, w: Math.cos(half) })
        .setFriction(0.4),
      fixed,
    );
    buildingHandles.add(c.handle);
  }
  return { rapier: RAPIER, world, buildingHandles, events: new RAPIER.EventQueue(true) };
}
