import {
  OSRM_BASE_URL,
  OSRM_TIMEOUT_MS,
  OSRM_MAX_RETRIES,
  OSRM_RETRY_BASE_DELAY_MS,
} from './osrm.config';
import {
  type Coordinate,
  type OsrmRouteResponse,
  type OsrmTableResponse,
  type RouteInfo,
  type DirectionStep,
  type StopRanking,
  OsrmError,
} from './osrm.types';
import { decodePolyline } from './polyline';

// ── Coordinate conversion ──

function toOsrmString(c: Coordinate): string {
  return `${c.longitude},${c.latitude}`;
}

// ── Retry helper ──

async function withRetry<T>(
  fn: (signal: AbortSignal) => Promise<T>,
  maxRetries: number,
  baseDelay: number,
  outerSignal?: AbortSignal,
): Promise<T> {
  let lastError: unknown;

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    if (outerSignal?.aborted) {
      const abortErr = new Error('Aborted');
      abortErr.name = 'AbortError';
      throw abortErr;
    }

    try {
      return await fn(outerSignal ?? new AbortController().signal);
    } catch (err) {
      lastError = err;

      if (err instanceof Error && err.name === 'AbortError') throw err;
      if (err instanceof OsrmError) throw err; // 4xx-level OSRM errors -- don't retry

      if (attempt < maxRetries) {
        const delay = baseDelay * Math.pow(2, attempt);
        await new Promise((r) => setTimeout(r, delay));
      }
    }
  }

  throw lastError;
}

// ── HTTP helper ──

async function osrmFetch<T>(path: string, signal: AbortSignal): Promise<T> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), OSRM_TIMEOUT_MS);

  // Link outer signal to inner controller
  const onAbort = () => controller.abort();
  signal.addEventListener('abort', onAbort);

  try {
    const response = await fetch(`${OSRM_BASE_URL}${path}`, {
      signal: controller.signal,
      headers: { Accept: 'application/json' },
    });

    if (!response.ok) {
      throw new Error(`OSRM HTTP ${response.status}`);
    }

    const data = await response.json();
    return data as T;
  } finally {
    clearTimeout(timeout);
    signal.removeEventListener('abort', onAbort);
  }
}

// ── Maneuver instruction builder ──

function buildInstruction(type: string, modifier?: string, name?: string): string {
  const road = name && name !== '' ? ` on ${name}` : '';

  switch (type) {
    case 'depart': return `Head${road}`;
    case 'arrive': return `Arrive at destination${road}`;
    case 'turn':
      if (modifier === 'left') return `Turn left${road}`;
      if (modifier === 'right') return `Turn right${road}`;
      if (modifier === 'slight left') return `Slight left${road}`;
      if (modifier === 'slight right') return `Slight right${road}`;
      if (modifier === 'sharp left') return `Sharp left${road}`;
      if (modifier === 'sharp right') return `Sharp right${road}`;
      if (modifier === 'uturn') return `Make a U-turn${road}`;
      return `Turn${road}`;
    case 'new name': return `Continue${road}`;
    case 'merge': return `Merge${road}`;
    case 'fork':
      if (modifier === 'left') return `Keep left${road}`;
      if (modifier === 'right') return `Keep right${road}`;
      return `Continue at fork${road}`;
    case 'roundabout':
    case 'rotary':
      return `Enter roundabout${road}`;
    case 'exit roundabout':
    case 'exit rotary':
      return `Exit roundabout${road}`;
    case 'end of road':
      if (modifier === 'left') return `Turn left${road}`;
      if (modifier === 'right') return `Turn right${road}`;
      return `Continue${road}`;
    case 'continue':
      return `Continue${modifier ? ` ${modifier}` : ''}${road}`;
    default:
      return `Continue${road}`;
  }
}

// ── Public API ──

export async function fetchRoute(
  origin: Coordinate,
  destination: Coordinate,
  signal?: AbortSignal,
): Promise<RouteInfo> {
  return withRetry(
    async (sig) => {
      const coords = `${toOsrmString(origin)};${toOsrmString(destination)}`;
      const path = `/route/v1/driving/${coords}?overview=full&geometries=polyline6&steps=true`;
      const data = await osrmFetch<OsrmRouteResponse>(path, sig);

      if (data.code !== 'Ok' || data.routes.length === 0) {
        throw new OsrmError(data.code, `No route found (${data.code})`);
      }

      const route = data.routes[0];
      const polyline = decodePolyline(route.geometry, 6);

      const steps: DirectionStep[] = route.legs.flatMap((leg) =>
        leg.steps.map((step) => ({
          instruction: buildInstruction(step.maneuver.type, step.maneuver.modifier, step.name),
          distanceMeters: step.distance,
          durationSeconds: step.duration,
          maneuverType: step.maneuver.type,
          coordinate: {
            latitude: step.maneuver.location[1],
            longitude: step.maneuver.location[0],
          },
        })),
      );

      return {
        polyline,
        durationSeconds: route.duration,
        distanceMeters: route.distance,
        steps,
      };
    },
    OSRM_MAX_RETRIES,
    OSRM_RETRY_BASE_DELAY_MS,
    signal,
  );
}

export async function fetchTable(
  origin: Coordinate,
  destinations: Coordinate[],
  signal?: AbortSignal,
): Promise<StopRanking[]> {
  return withRetry(
    async (sig) => {
      const allCoords = [origin, ...destinations].map(toOsrmString).join(';');
      const path = `/table/v1/driving/${allCoords}?sources=0&annotations=duration,distance`;
      const data = await osrmFetch<OsrmTableResponse>(path, sig);

      if (data.code !== 'Ok') {
        throw new OsrmError(data.code, `Table request failed (${data.code})`);
      }

      const durations = data.durations[0]; // row 0 = from source
      const distances = data.distances?.[0];

      return destinations.map((_, i) => ({
        index: i,
        travelTimeSeconds: durations[i + 1] ?? null, // +1 because source is index 0
        distanceMeters: distances ? (distances[i + 1] ?? null) : null,
      }));
    },
    OSRM_MAX_RETRIES,
    OSRM_RETRY_BASE_DELAY_MS,
    signal,
  );
}
