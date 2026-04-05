import { useRef, useEffect } from 'react';
import { StyleSheet, type ViewStyle } from 'react-native';
import MapView, { Marker, UrlTile, PROVIDER_DEFAULT } from 'react-native-maps';
import { StopMarker } from './StopMarker';
import { RouteOverlay } from './RouteOverlay';
import { MapLoadingOverlay } from './MapLoadingOverlay';
import { boundingRegion } from '../../utils/geo';
import { OSM_TILE_URL } from '../../services/osrm/osrm.config';
import type { Coordinate, RouteInfo } from '../../services/osrm/osrm.types';

interface DeliveryMapProps {
  driverLocation: Coordinate | null;
  destination: Coordinate;
  route: RouteInfo | null;
  isLoading: boolean;
  error: string | null;
  onRetry: () => void;
  style?: ViewStyle;
}

export function DeliveryMap({
  driverLocation,
  destination,
  route,
  isLoading,
  error,
  onRetry,
  style,
}: DeliveryMapProps) {
  const mapRef = useRef<MapView>(null);
  const hasFittedRef = useRef(false);

  // Fit map when route arrives or driver location first becomes available
  useEffect(() => {
    if (!mapRef.current) return;
    if (hasFittedRef.current && !route) return;

    const points: Coordinate[] = [destination];
    if (route) points.push(...route.polyline);
    if (driverLocation) points.push(driverLocation);

    if (points.length >= 2) {
      const region = boundingRegion(points, 1.6);
      mapRef.current.animateToRegion(region, 500);
      if (route) hasFittedRef.current = true;
    }
  }, [route, driverLocation, destination]);

  // Initial region before route loads
  const initialPoints: Coordinate[] = [destination];
  if (driverLocation) initialPoints.push(driverLocation);
  const initialRegion = boundingRegion(initialPoints, 2.0);

  return (
    <>
      <MapView
        ref={mapRef}
        style={[styles.map, style]}
        provider={PROVIDER_DEFAULT}
        initialRegion={initialRegion}
        showsUserLocation
        showsMyLocationButton={false}
        showsCompass
        rotateEnabled={false}
      >
        <UrlTile
          urlTemplate={OSM_TILE_URL}
          maximumZ={19}
          flipY={false}
          tileSize={256}
          zIndex={-1}
        />

        {driverLocation && (
          <Marker
            coordinate={driverLocation}
            title="You"
            pinColor="#2563EB"
            anchor={{ x: 0.5, y: 0.5 }}
            accessibilityLabel="Your current location"
          />
        )}

        <StopMarker coordinate={destination} label="Destination" />

        {route && <RouteOverlay polyline={route.polyline} />}
      </MapView>

      <MapLoadingOverlay isLoading={isLoading} error={error} onRetry={onRetry} />
    </>
  );
}

const styles = StyleSheet.create({
  map: { flex: 1 },
});
