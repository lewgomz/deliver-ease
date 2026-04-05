import { View, Text, StyleSheet, Pressable, ActivityIndicator } from 'react-native';
import {
  ArrowUp, CornerUpRight, CornerUpLeft, RotateCw,
  Navigation, MapPin, AlertCircle, RefreshCw,
} from 'lucide-react-native';
import type { RouteInfo, DirectionStep } from '../../services/osrm/osrm.types';
import type { StopDto } from 'delivery-shared';
import { AnimatedPressable } from '../animated/AnimatedPressable';
import { useColors } from '../../stores/themeStore';

interface DirectionsPanelProps {
  route: RouteInfo | null;
  isRerouting: boolean;
  isLoading: boolean;
  error: string | null;
  onRetry: () => void;
  stop: StopDto;
  onArrive: () => void;
  isArriving: boolean;
}

function formatDuration(seconds: number): string {
  if (seconds < 60) return '< 1 min';
  const mins = Math.round(seconds / 60);
  if (mins < 60) return `${mins} min`;
  const hrs = Math.floor(mins / 60);
  const rem = mins % 60;
  return rem > 0 ? `${hrs}h ${rem}m` : `${hrs}h`;
}

function formatDistance(meters: number): string {
  if (meters < 1000) return `${Math.round(meters)} m`;
  return `${(meters / 1000).toFixed(1)} km`;
}

function ManeuverIcon({ type }: { type: string }) {
  const size = 20;
  const color = '#fff';

  switch (type) {
    case 'turn':
    case 'end of road':
      return <CornerUpRight size={size} color={color} />;
    case 'depart':
    case 'new name':
    case 'continue':
      return <ArrowUp size={size} color={color} />;
    case 'arrive':
      return <MapPin size={size} color={color} />;
    case 'roundabout':
    case 'rotary':
      return <RotateCw size={size} color={color} />;
    default:
      return <Navigation size={size} color={color} />;
  }
}

export function DirectionsPanel({
  route,
  isRerouting,
  isLoading,
  error,
  onRetry,
  stop,
  onArrive,
  isArriving,
}: DirectionsPanelProps) {
  const colors = useColors();
  const currentStep = route?.steps[0];

  return (
    <View style={[styles.container, { backgroundColor: colors.surface }]}>
      {/* Current step instruction */}
      {currentStep && (
        <View style={styles.stepRow}>
          <View style={styles.maneuverIcon}>
            <ManeuverIcon type={currentStep.maneuverType} />
          </View>
          <View style={styles.stepInfo}>
            <Text style={[styles.stepInstruction, { color: colors.text }]} numberOfLines={2}>
              {currentStep.instruction}
            </Text>
            <Text style={[styles.stepDistance, { color: colors.textMuted }]}>{formatDistance(currentStep.distanceMeters)}</Text>
          </View>
        </View>
      )}

      {/* ETA + Distance bar */}
      {route && (
        <View style={styles.etaRow}>
          <View style={styles.etaBadge}>
            <Text style={[styles.etaValue, { color: colors.text }]}>{formatDuration(route.durationSeconds)}</Text>
            <Text style={[styles.etaLabel, { color: colors.textMuted }]}>ETA</Text>
          </View>
          <View style={[styles.etaDivider, { backgroundColor: colors.border }]} />
          <View style={styles.etaBadge}>
            <Text style={[styles.etaValue, { color: colors.text }]}>{formatDistance(route.distanceMeters)}</Text>
            <Text style={[styles.etaLabel, { color: colors.textMuted }]}>Distance</Text>
          </View>
          {isRerouting && (
            <>
              <View style={[styles.etaDivider, { backgroundColor: colors.border }]} />
              <View style={styles.rerouteIndicator}>
                <ActivityIndicator size="small" color={colors.primary} />
                <Text style={[styles.rerouteText, { color: colors.primary }]}>Rerouting</Text>
              </View>
            </>
          )}
        </View>
      )}

      {/* Loading state */}
      {isLoading && !route && (
        <View style={[styles.loadingRow, { backgroundColor: colors.primaryLight }]}>
          <ActivityIndicator size="small" color={colors.primary} />
          <Text style={[styles.loadingText, { color: colors.primary }]}>Loading route...</Text>
        </View>
      )}

      {/* Error state */}
      {error && (
        <Pressable onPress={onRetry} style={[styles.errorRow, { backgroundColor: colors.errorLight }]}>
          <AlertCircle size={14} color={colors.error} />
          <Text style={[styles.errorText, { color: colors.error }]}>{error}</Text>
          <RefreshCw size={14} color={colors.primary} />
        </Pressable>
      )}

      {/* Destination */}
      <View style={styles.destRow}>
        <MapPin size={14} color={colors.textSecondary} />
        <Text style={[styles.destText, { color: colors.textSecondary }]} numberOfLines={1}>{stop.address}</Text>
      </View>

      {/* Arrive button */}
      <AnimatedPressable
        onPress={onArrive}
        disabled={isArriving}
        style={[styles.arriveBtn, isArriving && styles.arriveBtnDisabled]}
        haptic
      >
        <Text style={styles.arriveBtnText}>
          {isArriving ? 'Marking Arrived...' : "I've Arrived"}
        </Text>
      </AnimatedPressable>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    position: 'absolute', bottom: 0, left: 0, right: 0,
    borderTopLeftRadius: 22, borderTopRightRadius: 22,
    paddingHorizontal: 20, paddingTop: 18, paddingBottom: 34,
    shadowColor: '#000', shadowOpacity: 0.1, shadowRadius: 16,
    shadowOffset: { width: 0, height: -4 }, elevation: 8,
    gap: 12,
  },

  // Step instruction
  stepRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  maneuverIcon: {
    width: 40, height: 40, borderRadius: 12, backgroundColor: '#2563EB',
    alignItems: 'center', justifyContent: 'center',
  },
  stepInfo: { flex: 1, gap: 2 },
  stepInstruction: { fontSize: 15, fontWeight: '700' },
  stepDistance: { fontSize: 12 },

  // ETA bar
  etaRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  etaBadge: { alignItems: 'center' },
  etaValue: { fontSize: 18, fontWeight: '800', letterSpacing: -0.5 },
  etaLabel: { fontSize: 10, fontWeight: '600', marginTop: 1 },
  etaDivider: { width: 1, height: 24 },
  rerouteIndicator: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  rerouteText: { fontSize: 12, fontWeight: '600' },

  // Destination
  destRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  destText: { fontSize: 13, flex: 1 },

  // Loading
  loadingRow: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
    borderRadius: 10, padding: 10,
  },
  loadingText: { fontSize: 13, fontWeight: '500' },

  // Error
  errorRow: {
    flexDirection: 'row', alignItems: 'center', gap: 8,
    borderRadius: 10, padding: 10,
  },
  errorText: { flex: 1, fontSize: 12 },

  // Arrive button
  arriveBtn: {
    alignItems: 'center', justifyContent: 'center',
    backgroundColor: '#16A34A', borderRadius: 16, height: 52,
    shadowColor: '#16A34A', shadowOpacity: 0.3, shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
  },
  arriveBtnDisabled: { backgroundColor: '#64748B', shadowOpacity: 0 },
  arriveBtnText: { color: '#fff', fontSize: 17, fontWeight: '700' },
});
