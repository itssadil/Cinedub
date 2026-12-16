export interface OsmNode {
  type: 'node';
  id: number;
  lat: number;
  lon: number;
  tags?: Record<string, string>;
}

export interface OsmWay {
  type: 'way';
  id: number;
  nodes: number[];
  tags?: Record<string, string>;
}

export type OsmElement = OsmNode | OsmWay | { type: 'relation'; id: number };

export interface OsmResponse {
  elements: OsmElement[];
}

export interface BBox {
  south: number;
  west: number;
  north: number;
  east: number;
}
