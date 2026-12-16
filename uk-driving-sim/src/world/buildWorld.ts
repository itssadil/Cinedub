import type { BuildingsFile, RoadsFile } from '../types/map';
import { buildBuildingMeshes, type BuildingMeshes } from './buildingGeometry';
import { buildMarkings } from './markings';
import { buildRoadMeshes, type RoadMeshes } from './roadGeometry';
import { RoadNetwork } from './roadNetwork';
import { TrafficSignalSystem } from './trafficSignals';
import type * as THREE from 'three';

export interface WorldData {
  roadsFile: RoadsFile;
  net: RoadNetwork;
  roads: RoadMeshes;
  markings: { white: THREE.BufferGeometry; yellow: THREE.BufferGeometry };
  buildings: BuildingMeshes;
  signals: TrafficSignalSystem;
  size: number;
}

/** Build every piece of static world data once (geometry, collider soups, signal controllers). */
export function buildWorld(roadsFile: RoadsFile, buildingsFile: BuildingsFile): WorldData {
  const net = new RoadNetwork(roadsFile);
  const roads = buildRoadMeshes(net);
  return {
    roadsFile,
    net,
    roads,
    markings: buildMarkings(net, roadsFile, roads.zones),
    buildings: buildBuildingMeshes(buildingsFile.buildings),
    signals: new TrafficSignalSystem(roadsFile.signals, roads.zones),
    size: roadsFile.meta.sizeMeters,
  };
}
