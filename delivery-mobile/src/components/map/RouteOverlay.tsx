import { Polyline } from 'react-native-maps';
import type { Coordinate } from '../../services/osrm/osrm.types';

interface RouteOverlayProps {
  polyline: Coordinate[];
}

export function RouteOverlay({ polyline }: RouteOverlayProps) {
  if (polyline.length < 2) return null;

  return (
    <Polyline
      coordinates={polyline}
      strokeColor="#2563EB"
      strokeWidth={4}
      lineDashPattern={undefined}
      geodesic
    />
  );
}
