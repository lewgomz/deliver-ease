import { Linking, Platform, View, Text, StyleSheet, Pressable, ActivityIndicator } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useMutation } from '@tanstack/react-query';
import { ChevronLeft, ExternalLink, MapPin } from 'lucide-react-native';
import { useActiveJobStore } from '@/stores/activeJobStore';
import { useTheme } from '../../../src/theme';
import { stopsApi } from '@/api/stops.api';
import { showSuccessToast, showErrorToast } from '@/utils/toast';
import { getErrorMessage } from '@/utils/errorHandler';
import { useLocation } from '@/hooks/useLocation';
import { useDeliveryRouting } from '@/hooks/useDeliveryRouting';
import { DeliveryMap } from '@/components/map/DeliveryMap';
import { DirectionsPanel } from '@/components/map/DirectionsPanel';
import { ErrorBoundary } from '@/components/ErrorBoundary';
import { MapErrorFallback } from '@/components/MapErrorFallback';
import type { Coordinate } from '@/services/osrm/osrm.types';

export default function DriveScreen() {
  const { stopId } = useLocalSearchParams<{ stopId: string }>();
  const router = useRouter();
  const { stops, setFlowStep } = useActiveJobStore();
  const { colors } = useTheme();
  const stop = stops.find((s) => s.id === stopId);

  const { location, hasPermission, requestPermission } = useLocation();
  const driverLocation: Coordinate | null = location
    ? { latitude: location.coords.latitude, longitude: location.coords.longitude }
    : null;

  const destination: Coordinate | null = stop
    ? { latitude: stop.lat, longitude: stop.lng }
    : null;

  const { route, isLoading, error, isRerouting, retry } = useDeliveryRouting({
    origin: driverLocation,
    destination,
    enabled: Boolean(stop),
  });

  const { mutate: arrive, isPending } = useMutation({
    mutationFn: () => stopsApi.arrive(stopId),
    onSuccess: () => {
      setFlowStep('arrived');
      showSuccessToast('Arrived', 'Scan packages at this stop');
      router.push(`/active/stop/${stopId}/arrived`);
    },
    onError: (err) => {
      const msg = getErrorMessage(err);
      if (msg.toLowerCase().includes('already') || msg.toLowerCase().includes('status') || (err as any)?.code === 'invalid_status') {
        setFlowStep('arrived');
        router.push(`/active/stop/${stopId}/arrived`);
        return;
      }
      showErrorToast('Failed to Mark Arrival', msg);
    },
  });

  function openExternalMaps() {
    if (!stop) return;
    const dest = encodeURIComponent(stop.address);
    const url = Platform.OS === 'ios'
      ? `maps://?daddr=${dest}&dirflg=d`
      : `google.navigation:q=${dest}`;
    Linking.openURL(url).catch(() => {
      Linking.openURL(`https://maps.google.com/maps?daddr=${dest}`);
    });
  }

  if (!stop || !destination) {
    return (
      <View style={[styles.loadingContainer, { backgroundColor: colors.background }]}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.background }]} edges={['top']}>
      {/* Navbar */}
      <View style={[styles.navbar, { backgroundColor: colors.surface, borderBottomColor: colors.border }]}>
        <Pressable onPress={() => router.back()} style={styles.navBtn} hitSlop={8} accessibilityRole="button" accessibilityLabel="Go back">
          <ChevronLeft size={22} color={colors.text} />
        </Pressable>
        <Text style={[styles.navTitle, { color: colors.text }]}>Navigate</Text>
        <Pressable onPress={openExternalMaps} style={styles.navBtn} hitSlop={8} accessibilityRole="button" accessibilityLabel="Open in external maps app">
          <ExternalLink size={18} color={colors.textSecondary} />
        </Pressable>
      </View>

      {/* Location permission banner */}
      {hasPermission === false && (
        <Pressable onPress={requestPermission} style={[styles.permissionBanner, { backgroundColor: colors.warningLight }]} accessibilityRole="button" accessibilityLabel="Location access needed for navigation. Tap to enable.">
          <MapPin size={14} color={colors.warningBannerText} accessibilityElementsHidden />
          <Text style={[styles.permissionText, { color: colors.warningBannerText }]}>Location access needed for navigation. Tap to enable.</Text>
        </Pressable>
      )}
      {hasPermission === true && !driverLocation && (
        <View style={[styles.locatingBanner, { backgroundColor: colors.primaryLight }]}>
          <ActivityIndicator size="small" color={colors.primary} />
          <Text style={[styles.locatingText, { color: colors.primary }]}>Getting your location...</Text>
        </View>
      )}

      {/* Map */}
      <View style={styles.mapContainer}>
        <ErrorBoundary level="component" fallback={<MapErrorFallback onRetry={retry} destinationAddress={stop?.address} />}>
        <DeliveryMap
          driverLocation={driverLocation}
          destination={destination}
          route={route}
          isLoading={isLoading}
          error={error}
          onRetry={retry}
        />
        </ErrorBoundary>

        {/* Directions panel */}
        <DirectionsPanel
          route={route}
          isRerouting={isRerouting}
          isLoading={isLoading}
          error={error}
          onRetry={retry}
          stop={stop}
          onArrive={() => arrive()}
          isArriving={isPending}
        />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  loadingContainer: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  navbar: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: 16, paddingVertical: 10,
    borderBottomWidth: 1,
  },
  navBtn: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center' },
  navTitle: { fontSize: 17, fontWeight: '700' },
  permissionBanner: {
    flexDirection: 'row', alignItems: 'center', gap: 8,
    paddingHorizontal: 16, paddingVertical: 10,
  },
  permissionText: { flex: 1, fontSize: 13, fontWeight: '500' },
  locatingBanner: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
    paddingVertical: 8,
  },
  locatingText: { fontSize: 13, fontWeight: '500' },
  mapContainer: { flex: 1 },
});
