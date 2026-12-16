/** JSON contract shared by the offline map pipeline (scripts/) and the game (src/). */

export type Vec2 = [number, number]; // [x, z] metres; x = east, z = south

export interface RoadData {
  id: number;
  name: string;
  highway: string;
  points: Vec2[];
  /** Node id per point; shared ids mark junctions. */
  nodes: number[];
  width: number;
  lanes: number;
  maxspeedMph: number;
  oneway: boolean;
  roundabout: boolean;
}

export interface SignalApproach {
  /** Unit direction of travel towards the signal. */
  dir: Vec2;
  roadId: number;
  width: number;
  oneway: boolean;
}

export interface SignalData {
  id: number;
  pos: Vec2;
  approaches: SignalApproach[];
}

export interface CrossingData {
  id: number;
  pos: Vec2;
  /** Unit road tangent at the crossing. */
  dir: Vec2;
  width: number;
  zebra: boolean;
}

export interface MapMeta {
  source: 'overpass' | 'sample';
  name: string;
  center: { lat: number; lon: number };
  bbox: [number, number, number, number]; // south, west, north, east
  sizeMeters: number;
  generatedAt: string;
}

export interface RoadsFile {
  meta: MapMeta;
  roads: RoadData[];
  signals: SignalData[];
  crossings: CrossingData[];
}

export type RoofType = 'gabled' | 'hipped' | 'flat';
export type WallMaterial = 'brick' | 'render' | 'stone';

export interface BuildingData {
  id: number;
  footprint: Vec2[]; // counter-clockwise when viewed from above (+y), not closed
  height: number;
  levels: number;
  roof: RoofType;
  wall: WallMaterial;
}

export interface BuildingsFile {
  meta: MapMeta;
  buildings: BuildingData[];
}
