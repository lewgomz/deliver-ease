import { View, Text, StyleSheet } from 'react-native';
import { Marker, Callout } from 'react-native-maps';
import type { Coordinate } from '../../services/osrm/osrm.types';

interface StopMarkerProps {
  coordinate: Coordinate;
  label: string;
  stopNumber?: number;
  status?: 'pending' | 'current' | 'completed' | 'skipped';
}

const STATUS_COLORS = {
  pending: '#64748B',
  current: '#2563EB',
  completed: '#22C55E',
  skipped: '#F59E0B',
} as const;

export function StopMarker({ coordinate, label, stopNumber, status = 'current' }: StopMarkerProps) {
  const color = STATUS_COLORS[status];

  return (
    <Marker coordinate={coordinate} anchor={{ x: 0.5, y: 1 }} accessibilityLabel={`${label}${stopNumber !== undefined ? `, stop ${stopNumber}` : ''}, ${status}`}>
      <View style={styles.container}>
        <View style={[styles.pin, { backgroundColor: color }]}>
          {stopNumber !== undefined ? (
            <Text style={styles.number}>{stopNumber}</Text>
          ) : (
            <View style={styles.innerDot} />
          )}
        </View>
        <View style={[styles.tail, { borderTopColor: color }]} />
      </View>
      <Callout>
        <View style={styles.callout}>
          <Text style={styles.calloutText}>{label}</Text>
        </View>
      </Callout>
    </Marker>
  );
}

const styles = StyleSheet.create({
  container: { alignItems: 'center' },
  pin: {
    width: 30, height: 30, borderRadius: 15,
    alignItems: 'center', justifyContent: 'center',
    shadowColor: '#000', shadowOpacity: 0.2, shadowRadius: 4,
    shadowOffset: { width: 0, height: 2 }, elevation: 4,
  },
  number: { color: '#fff', fontSize: 13, fontWeight: '800' },
  innerDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: '#fff' },
  tail: {
    width: 0, height: 0,
    borderLeftWidth: 6, borderRightWidth: 6, borderTopWidth: 8,
    borderLeftColor: 'transparent', borderRightColor: 'transparent',
    marginTop: -1,
  },
  callout: { padding: 4, minWidth: 100 },
  calloutText: { fontSize: 13, fontWeight: '600', color: '#0F172A' },
});
