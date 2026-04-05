import React from 'react';
import { View, Text, Pressable, StyleSheet } from 'react-native';
import { BarChart3, RefreshCw } from 'lucide-react-native';

interface ChartErrorFallbackProps {
  onRetry?: () => void;
}

export function ChartErrorFallback({ onRetry }: ChartErrorFallbackProps) {
  return (
    <View style={styles.container}>
      <BarChart3 size={32} color="#64748B" />
      <Text style={styles.text}>Chart unavailable</Text>
      {onRetry && (
        <Pressable
          style={styles.retryButton}
          onPress={onRetry}
          accessibilityRole="button"
          accessibilityLabel="Retry loading chart"
        >
          <RefreshCw size={14} color="#2563EB" />
          <Text style={styles.retryText}>Retry</Text>
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    justifyContent: 'center',
    padding: 32,
    backgroundColor: '#F8FAFC',
    borderRadius: 16,
    minHeight: 200,
  },
  text: {
    fontSize: 14,
    color: '#64748B',
    marginTop: 8,
    marginBottom: 12,
  },
  retryButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  retryText: {
    fontSize: 14,
    color: '#2563EB',
    fontWeight: '500',
  },
});
