import { useState, useEffect, useRef, useCallback } from 'react';
import type { Coordinate, RouteInfo } from '../services/osrm/osrm.types';
import { fetchRoute } from '../services/osrm/osrm.client';
import { distanceToPolyline } from '../utils/geo';
import {
  REROUTE_THRESHOLD_METERS,
  REROUTE_DEBOUNCE_MS,
  REROUTE_CONSECUTIVE_CHECKS,
} from '../services/osrm/osrm.config';

interface UseDeliveryRoutingOptions {
  origin: Coordinate | null;
  destination: Coordinate | null;
  enabled?: boolean;
}

interface UseDeliveryRoutingResult {
  route: RouteInfo | null;
  isLoading: boolean;
  error: string | null;
  isRerouting: boolean;
  retry: () => void;
}

export function useDeliveryRouting({
  origin,
  destination,
  enabled = true,
}: UseDeliveryRoutingOptions): UseDeliveryRoutingResult {
  const [route, setRoute] = useState<RouteInfo | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isRerouting, setIsRerouting] = useState(false);

  const abortRef = useRef<AbortController | null>(null);
  const lastRerouteRef = useRef<number>(0);
  const deviationCountRef = useRef<number>(0);
  const fetchIdRef = useRef<number>(0);

  const doFetch = useCallback(
    async (o: Coordinate, d: Coordinate, reroute: boolean) => {
      // Abort previous request
      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;

      const id = ++fetchIdRef.current;

      if (reroute) {
        setIsRerouting(true);
      } else {
        setIsLoading(true);
        setError(null);
      }

      try {
        const result = await fetchRoute(o, d, controller.signal);
        // Only apply if this is still the latest fetch
        if (fetchIdRef.current === id) {
          setRoute(result);
          setError(null);
          lastRerouteRef.current = Date.now();
          deviationCountRef.current = 0;
        }
      } catch (err) {
        if (err instanceof Error && err.name === 'AbortError') return;
        if (fetchIdRef.current === id) {
          setError(err instanceof Error ? err.message : 'Failed to fetch route');
        }
      } finally {
        if (fetchIdRef.current === id) {
          setIsLoading(false);
          setIsRerouting(false);
        }
      }
    },
    [],
  );

  // Initial route fetch when origin/destination become available
  const hasOrigin = origin !== null;
  useEffect(() => {
    if (!enabled || !origin || !destination) return;
    if (!route) {
      doFetch(origin, destination, false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    enabled,
    hasOrigin, // Re-run when origin goes from null → value
    destination?.latitude,
    destination?.longitude,
  ]);

  // Reroute detection on origin change
  useEffect(() => {
    if (!enabled || !origin || !destination || !route) return;

    const dist = distanceToPolyline(origin, route.polyline);
    if (dist > REROUTE_THRESHOLD_METERS) {
      deviationCountRef.current++;
    } else {
      deviationCountRef.current = 0;
      return;
    }

    if (deviationCountRef.current < REROUTE_CONSECUTIVE_CHECKS) return;

    const now = Date.now();
    if (now - lastRerouteRef.current < REROUTE_DEBOUNCE_MS) return;

    doFetch(origin, destination, true);
  }, [enabled, origin?.latitude, origin?.longitude, destination, route, doFetch]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  const retry = useCallback(() => {
    if (origin && destination) {
      setRoute(null);
      doFetch(origin, destination, false);
    }
  }, [origin, destination, doFetch]);

  return { route, isLoading, error, isRerouting, retry };
}
