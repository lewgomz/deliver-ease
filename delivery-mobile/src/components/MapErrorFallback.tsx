import React from 'react';
import { View, Text, Pressable, StyleSheet, Linking, Platform } from 'react-native';
import { MapPin, RefreshCw, ExternalLink } from 'lucide-react-native';

interface MapErrorFallbackProps {
  onRetry?: () => void;
  destinationAddress?: string;
}

export function MapErrorFallback({ onRetry, destinationAddress }: MapErrorFallbackProps) {
  const openExternalMaps = () => {
    if (!destinationAddress) return;
    const url =
      Platform.OS === 'ios'
        ? `maps:?q=${encodeURIComponent(destinationAddress)}`
        : `geo:0,0?q=${encodeURIComponent(destinationAddress)}`;
    Linking.openURL(url).catch(() => {});
  };

  return (
    <View style={styles.container}>
      <MapPin size={40} color="#64748B" />
      <Text style={styles.title}>Map unavailable</Text>
      <Text style={styles.subtitle}>Navigation data could not be loaded</Text>
      <View style={styles.actions}>
        {onRetry && (
          <Pressable
            style={styles.retryButton}
            onPress={onRetry}
            accessibilityRole="button"
            accessibilityLabel="Retry loading map"
          >
            <RefreshCw size={14} color="#2563EB" />
            <Text style={styles.retryText}>Retry</Text>
          </Pressable>
        )}
        {destinationAddress && (
          <Pressable
            style={styles.mapsButton}
            onPress={openExternalMaps}
            accessibilityRole="button"
            accessibilityLabel="Open destination in external maps app"
          >
            <ExternalLink size={14} color="#FFFFFF" />
            <Text style={styles.mapsText}>Open in Maps</Text>
          </Pressable>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
    backgroundColor: '#F8FAFC',
  },
  title: {
    fontSize: 18,
    fontWeight: '600',
    color: '#0F172A',
    marginTop: 12,
  },
  subtitle: {
    fontSize: 14,
    color: '#64748B',
    marginTop: 4,
    marginBottom: 20,
  },
  actions: {
    flexDirection: 'row',
    gap: 12,
  },
  retryButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  retryText: {
    fontSize: 14,
    color: '#2563EB',
    fontWeight: '500',
  },
  mapsButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 10,
    backgroundColor: '#2563EB',
  },
  mapsText: {
    fontSize: 14,
    color: '#FFFFFF',
    fontWeight: '500',
  },
});
