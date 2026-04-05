export const OSRM_BASE_URL =
  process.env.EXPO_PUBLIC_OSRM_URL ?? 'https://router.project-osrm.org';

export const OSM_TILE_URL = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';

export const OSRM_TIMEOUT_MS = 15_000;
export const OSRM_MAX_RETRIES = 1;
export const OSRM_RETRY_BASE_DELAY_MS = 1_000;

export const REROUTE_THRESHOLD_METERS = 50;
export const REROUTE_DEBOUNCE_MS = 5_000;
export const REROUTE_CONSECUTIVE_CHECKS = 2;

export const TABLE_MAX_STOPS = 25;
export const STOP_RANKING_DEBOUNCE_METERS = 500;
