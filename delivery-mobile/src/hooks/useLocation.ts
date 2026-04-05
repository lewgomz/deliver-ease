import { useEffect, useState, useRef } from 'react';
import * as Location from 'expo-location';
import { LOCATION_CONFIG } from '../config/app.config';

interface UseLocationResult {
  location: Location.LocationObject | null;
  hasPermission: boolean | null;
  requestPermission: () => Promise<void>;
}

export function useLocation(): UseLocationResult {
  const [location, setLocation] = useState<Location.LocationObject | null>(null);
  const [hasPermission, setHasPermission] = useState<boolean | null>(null);
  const subscriptionRef = useRef<Location.LocationSubscription | null>(null);

  async function startWatching() {
    // Get an initial position immediately so the map doesn't wait for the first watch update
    try {
      const current = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });
      setLocation(current);
    } catch {
      // Fallback: last known position
      const last = await Location.getLastKnownPositionAsync();
      if (last) setLocation(last);
    }

    // Then start continuous watching
    subscriptionRef.current = await Location.watchPositionAsync(
      { accuracy: Location.Accuracy.High, timeInterval: LOCATION_CONFIG.TIME_INTERVAL_MS, distanceInterval: LOCATION_CONFIG.DISTANCE_INTERVAL_M },
      (loc) => setLocation(loc),
    );
  }

  async function requestPermission() {
    const { status } = await Location.requestForegroundPermissionsAsync();
    const granted = status === 'granted';
    setHasPermission(granted);
    if (granted) {
      startWatching();
    }
  }

  useEffect(() => {
    Location.getForegroundPermissionsAsync().then(async ({ status }) => {
      const granted = status === 'granted';
      setHasPermission(granted);
      if (granted) {
        startWatching();
      } else {
        // Auto-request if not yet determined
        const { status: newStatus } = await Location.requestForegroundPermissionsAsync();
        const nowGranted = newStatus === 'granted';
        setHasPermission(nowGranted);
        if (nowGranted) {
          startWatching();
        }
      }
    });

    return () => {
      subscriptionRef.current?.remove();
    };
  }, []);

  return { location, hasPermission, requestPermission };
}
