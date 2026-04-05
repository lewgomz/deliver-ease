import { View, StyleSheet } from 'react-native';
import { Marker } from 'react-native-maps';
import type { Coordinate } from '../../services/osrm/osrm.types';

interface DriverMarkerProps {
  coordinate: Coordinate | null;
}

export function DriverMarker({ coordinate }: DriverMarkerProps) {
  if (!coordinate) return null;

  return (
    <Marker
      coordinate={coordinate}
      anchor={{ x: 0.5, y: 0.5 }}
      flat
      tracksViewChanges={false}
      title="Your location"
    >
      <View style={styles.container}>
        <View style={styles.outerRing} />
        <View style={styles.dot} />
      </View>
    </Marker>
  );
}

const styles = StyleSheet.create({
  container: { width: 28, height: 28, alignItems: 'center', justifyContent: 'center' },
  outerRing: {
    position: 'absolute',
    width: 28, height: 28, borderRadius: 14,
    backgroundColor: 'rgba(37, 99, 235, 0.15)',
    borderWidth: 1, borderColor: 'rgba(37, 99, 235, 0.3)',
  },
  dot: {
    width: 14, height: 14, borderRadius: 7,
    backgroundColor: '#2563EB',
    borderWidth: 2.5, borderColor: '#fff',
  },
});
