import type { Vec2 } from '../../src/types/map';
import type { BBox } from './osmTypes';

const M_PER_DEG_LAT = 110_574;
const M_PER_DEG_LON_EQ = 111_320;

/** Local equirectangular projection; accurate to cm level over ~1 km. x = east, z = south. */
export function makeProjection(lat0: number, lon0: number) {
  const kx = M_PER_DEG_LON_EQ * Math.cos((lat0 * Math.PI) / 180);
  return (lat: number, lon: number): Vec2 => [
    round2((lon - lon0) * kx),
    round2(-(lat - lat0) * M_PER_DEG_LAT),
  ];
}

/** Bounding box of a square of `sizeMeters` centred on lat/lon. */
export function bboxAround(lat: number, lon: number, sizeMeters: number): BBox {
  const half = sizeMeters / 2;
  const dLat = half / M_PER_DEG_LAT;
  const dLon = half / (M_PER_DEG_LON_EQ * Math.cos((lat * Math.PI) / 180));
  return { south: lat - dLat, west: lon - dLon, north: lat + dLat, east: lon + dLon };
}

export function round2(v: number): number {
  return Math.round(v * 100) / 100;
}
