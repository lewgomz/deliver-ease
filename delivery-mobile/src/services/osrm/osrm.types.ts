// ── Coordinate primitives ──

export interface Coordinate {
  latitude: number;
  longitude: number;
}

/** OSRM uses [longitude, latitude] order */
export type OsrmCoordinate = [number, number];

// ── OSRM API response types ──

export interface OsrmRouteResponse {
  code: string;
  routes: OsrmRoute[];
}

export interface OsrmRoute {
  geometry: string;
  duration: number;
  distance: number;
  legs: OsrmLeg[];
}

export interface OsrmLeg {
  duration: number;
  distance: number;
  steps: OsrmStep[];
}

export interface OsrmStep {
  geometry: string;
  duration: number;
  distance: number;
  name: string;
  maneuver: OsrmManeuver;
}

export interface OsrmManeuver {
  type: string;
  modifier?: string;
  location: OsrmCoordinate;
}

export interface OsrmTableResponse {
  code: string;
  durations: (number | null)[][];
  distances?: (number | null)[][];
}

// ── Domain types (consumed by hooks/components) ──

export interface RouteInfo {
  polyline: Coordinate[];
  durationSeconds: number;
  distanceMeters: number;
  steps: DirectionStep[];
}

export interface DirectionStep {
  instruction: string;
  distanceMeters: number;
  durationSeconds: number;
  maneuverType: string;
  coordinate: Coordinate;
}

export interface StopRanking {
  index: number;
  travelTimeSeconds: number | null;
  distanceMeters: number | null;
}

// ── Error ──

export class OsrmError extends Error {
  constructor(
    public readonly code: string,
    message: string,
  ) {
    super(message);
    this.name = 'OsrmError';
  }
}
