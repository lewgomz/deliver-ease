import { View, Text, StyleSheet, ActivityIndicator, Pressable } from 'react-native';
import { useColors } from '../../stores/themeStore';

interface MapLoadingOverlayProps {
  isLoading: boolean;
  error: string | null;
  onRetry: () => void;
}

export function MapLoadingOverlay({ isLoading, error, onRetry }: MapLoadingOverlayProps) {
  const colors = useColors();

  if (!isLoading && !error) return null;

  return (
    <View style={[styles.overlay, { backgroundColor: colors.background + 'D9' }]}>
      {isLoading && !error && (
        <>
          <ActivityIndicator size="large" color={colors.primary} />
          <Text style={[styles.loadingText, { color: colors.textSecondary }]}>Loading route...</Text>
        </>
      )}
      {error && (
        <>
          <Text style={[styles.errorText, { color: colors.error }]}>{error}</Text>
          <Pressable onPress={onRetry} style={styles.retryBtn}>
            <Text style={styles.retryText}>Retry</Text>
          </Pressable>
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  overlay: {
    ...StyleSheet.absoluteFillObject,
    justifyContent: 'center', alignItems: 'center', gap: 12,
  },
  loadingText: { fontSize: 14, fontWeight: '500' },
  errorText: { fontSize: 14, fontWeight: '600', textAlign: 'center', paddingHorizontal: 32 },
  retryBtn: {
    backgroundColor: '#2563EB', borderRadius: 12,
    paddingHorizontal: 24, paddingVertical: 10,
  },
  retryText: { color: '#fff', fontSize: 14, fontWeight: '700' },
});
