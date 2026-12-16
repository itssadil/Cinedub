import type { BuildingsFile, MapMeta, RoadsFile } from '../../src/types/map';
import { buildBuildings } from './processBuildings';
import { buildCrossings, buildRoads, buildSignals } from './processRoads';
import type { OsmNode, OsmResponse, OsmWay } from './osmTypes';
import { bboxAround, makeProjection } from './projection';

export interface ProcessOptions {
  lat: number;
  lon: number;
  sizeMeters: number;
  source: MapMeta['source'];
  name: string;
}

/** Convert raw Overpass JSON into the game's static road + building files. */
export function processOsm(osm: OsmResponse, opt: ProcessOptions): { roads: RoadsFile; buildings: BuildingsFile } {
  const nodes = new Map<number, OsmNode>();
  const ways: OsmWay[] = [];
  for (const el of osm.elements) {
    if (el.type === 'node') nodes.set(el.id, el);
    else if (el.type === 'way') ways.push(el);
  }
  const project = makeProjection(opt.lat, opt.lon);
  const limit = opt.sizeMeters / 2;
  const bb = bboxAround(opt.lat, opt.lon, opt.sizeMeters);
  const meta: MapMeta = {
    source: opt.source,
    name: opt.name,
    center: { lat: opt.lat, lon: opt.lon },
    bbox: [bb.south, bb.west, bb.north, bb.east],
    sizeMeters: opt.sizeMeters,
    generatedAt: new Date().toISOString(),
  };

  const roads = buildRoads(ways, nodes, project, limit);
  const all = [...nodes.values()];
  const signalNodes = all.filter((n) => n.tags?.highway === 'traffic_signals');
  const crossingNodes = all.filter((n) => n.tags?.highway === 'crossing');
  const buildings = buildBuildings(ways, nodes, project, limit);

  return {
    roads: {
      meta,
      roads,
      signals: buildSignals(signalNodes, roads),
      crossings: buildCrossings(crossingNodes, roads),
    },
    buildings: { meta, buildings },
  };
}
