import { useState, useEffect, useRef } from 'react';
import type { Coordinate, StopRanking } from '../services/osrm/osrm.types';
import { fetchTable } from '../services/osrm/osrm.client';
import { haversineDistance } from '../utils/geo';
import { TABLE_MAX_STOPS, STOP_RANKING_DEBOUNCE_METERS } from '../services/osrm/osrm.config';
import type { StopDto } from 'delivery-shared';

interface UseStopRankingOptions {
  driverLocation: Coordinate | null;
  stops: StopDto[];
  completedStopIds: string[];
  skippedStopIds: string[];
  enabled?: boolean;
}

interface RankedStop extends StopDto {
  travelTimeSeconds: number | null;
}

interface UseStopRankingResult {
  rankedStops: RankedStop[];
  isLoading: boolean;
  error: string | null;
}

export function useStopRanking({
  driverLocation,
  stops,
  completedStopIds,
  skippedStopIds,
  enabled = true,
}: UseStopRankingOptions): UseStopRankingResult {
  const [rankedStops, setRankedStops] = useState<RankedStop[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const abortRef = useRef<AbortController | null>(null);
  const lastQueryLocationRef = useRef<Coordinate | null>(null);

  useEffect(() => {
    if (!enabled || !driverLocation) return;

    // Filter to pending stops
    const pending = stops.filter(
      (s) => !completedStopIds.includes(s.id) && !skippedStopIds.includes(s.id),
    );

    if (pending.length === 0) {
      setRankedStops([]);
      return;
    }

    // Debounce by driver movement
    if (lastQueryLocationRef.current) {
      const moved = haversineDistance(driverLocation, lastQueryLocationRef.current);
      if (moved < STOP_RANKING_DEBOUNCE_METERS) return;
    }

    const capped = pending.slice(0, TABLE_MAX_STOPS);

    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setIsLoading(true);
    lastQueryLocationRef.current = driverLocation;

    const destinations: Coordinate[] = capped.map((s) => ({
      latitude: s.lat,
      longitude: s.lng,
    }));

    fetchTable(driverLocation, destinations, controller.signal)
      .then((rankings) => {
        if (controller.signal.aborted) return;

        const ranked: RankedStop[] = rankings
          .map((r) => ({
            ...capped[r.index],
            travelTimeSeconds: r.travelTimeSeconds,
          }))
          .sort((a, b) => {
            if (a.travelTimeSeconds === null) return 1;
            if (b.travelTimeSeconds === null) return -1;
            return a.travelTimeSeconds - b.travelTimeSeconds;
          });

        setRankedStops(ranked);
        setError(null);
      })
      .catch((err) => {
        if (err instanceof Error && err.name === 'AbortError') return;
        setError(err instanceof Error ? err.message : 'Failed to rank stops');
      })
      .finally(() => {
        if (!controller.signal.aborted) setIsLoading(false);
      });

    return () => controller.abort();
  }, [enabled, driverLocation?.latitude, driverLocation?.longitude, stops, completedStopIds, skippedStopIds]);

  return { rankedStops, isLoading, error };
}
