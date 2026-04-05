import type { Coordinate } from '../services/osrm/osrm.types';

const EARTH_RADIUS_METERS = 6_371_000;

function toRad(deg: number): number {
  return (deg * Math.PI) / 180;
}

/** Haversine distance between two points in meters */
export function haversineDistance(a: Coordinate, b: Coordinate): number {
  const dLat = toRad(b.latitude - a.latitude);
  const dLng = toRad(b.longitude - a.longitude);
  const sinLat = Math.sin(dLat / 2);
  const sinLng = Math.sin(dLng / 2);
  const h = sinLat * sinLat + Math.cos(toRad(a.latitude)) * Math.cos(toRad(b.latitude)) * sinLng * sinLng;
  return 2 * EARTH_RADIUS_METERS * Math.asin(Math.sqrt(h));
}

/** Minimum distance in meters from a point to any segment of a polyline */
export function distanceToPolyline(point: Coordinate, polyline: Coordinate[]): number {
  if (polyline.length === 0) return Infinity;
  if (polyline.length === 1) return haversineDistance(point, polyline[0]);

  let minDist = Infinity;

  for (let i = 0; i < polyline.length - 1; i++) {
    const dist = distanceToSegment(point, polyline[i], polyline[i + 1]);
    if (dist < minDist) minDist = dist;
  }

  return minDist;
}

function distanceToSegment(p: Coordinate, a: Coordinate, b: Coordinate): number {
  const ab = haversineDistance(a, b);
  if (ab < 0.1) return haversineDistance(p, a); // degenerate segment

  const ap = haversineDistance(a, p);
  const bp = haversineDistance(b, p);

  // Project point onto line using approximate planar math (accurate enough at short distances)
  const t = Math.max(0, Math.min(1, dotProjection(p, a, b)));
  const projected: Coordinate = {
    latitude: a.latitude + t * (b.latitude - a.latitude),
    longitude: a.longitude + t * (b.longitude - a.longitude),
  };

  return haversineDistance(p, projected);
}

function dotProjection(p: Coordinate, a: Coordinate, b: Coordinate): number {
  const dx = b.longitude - a.longitude;
  const dy = b.latitude - a.latitude;
  const lenSq = dx * dx + dy * dy;
  if (lenSq === 0) return 0;
  return ((p.longitude - a.longitude) * dx + (p.latitude - a.latitude) * dy) / lenSq;
}

/** Compute a MapView region that fits all coordinates with padding */
export function boundingRegion(
  coordinates: Coordinate[],
  paddingFactor = 1.5,
): { latitude: number; longitude: number; latitudeDelta: number; longitudeDelta: number } {
  if (coordinates.length === 0) {
    return { latitude: 37.7749, longitude: -122.4194, latitudeDelta: 0.05, longitudeDelta: 0.05 };
  }

  let minLat = Infinity;
  let maxLat = -Infinity;
  let minLng = Infinity;
  let maxLng = -Infinity;

  for (const c of coordinates) {
    if (c.latitude < minLat) minLat = c.latitude;
    if (c.latitude > maxLat) maxLat = c.latitude;
    if (c.longitude < minLng) minLng = c.longitude;
    if (c.longitude > maxLng) maxLng = c.longitude;
  }

  const latDelta = Math.max((maxLat - minLat) * paddingFactor, 0.005);
  const lngDelta = Math.max((maxLng - minLng) * paddingFactor, 0.005);

  return {
    latitude: (minLat + maxLat) / 2,
    longitude: (minLng + maxLng) / 2,
    latitudeDelta: latDelta,
    longitudeDelta: lngDelta,
  };
}
