import React, { useCallback, useEffect } from 'react';
import { FlatList, View, Text, StyleSheet } from 'react-native';
import { useRouter } from 'expo-router';
import { Clock, MapPin, ChevronRight, Truck } from 'lucide-react-native';
import { useMyJobs } from '../../../src/hooks/useJobs';
import { useQueueStore } from '../../../src/stores/queueStore';
import { useTheme } from '../../../src/theme';
import { formatCurrency, formatTimeRange } from '../../../src/utils/formatters';
import { StaggeredItem } from '../../../src/components/animated/StaggeredList';
import { AnimatedPressable } from '../../../src/components/animated/AnimatedPressable';
import { EmptyState } from '../../../src/components/EmptyState';
import type { JobDto } from 'delivery-shared';

function useStatusConfig() {
  const { colors } = useTheme();
  return {
    ACCEPTED: { label: 'Scheduled', bg: colors.primaryLight, color: colors.primary, dot: colors.primary },
    IN_PROGRESS: { label: 'In Progress', bg: colors.successLight, color: colors.success, dot: colors.success },
  } as Record<string, { label: string; bg: string; color: string; dot: string }>;
}

export default function QueueScreen() {
  const { colors, spacing, radius, shadow, typography, iconSize } = useTheme();
  const router = useRouter();
  const { data: jobs = [] } = useMyJobs();
  const jobList = jobs as JobDto[];
  const setJobs = useQueueStore((s) => s.setJobs);

  // Sync queueStore with React Query data so wouldOverlap works correctly
  useEffect(() => {
    setJobs(jobList);
  }, [jobList, setJobs]);

  const keyExtractor = useCallback((item: JobDto) => item.id, []);

  return (
    <View style={[styles.safe, { backgroundColor: colors.background }]}>
      <View
        style={[
          styles.header,
          { paddingHorizontal: spacing.xl, paddingTop: spacing.xs, paddingBottom: spacing.md },
        ]}
      >
        <Text
          style={[typography.label, { color: colors.textMuted }]}
          accessibilityRole="header"
        >
          MY ROUTES
        </Text>
        <Text
          style={[typography.caption, { color: colors.textMuted }]}
          accessibilityLabel={jobList.length === 0 ? 'No active routes' : `${jobList.length} route${jobList.length !== 1 ? 's' : ''}`}
        >
          {jobList.length === 0 ? 'No active routes' : `${jobList.length} route${jobList.length !== 1 ? 's' : ''}`}
        </Text>
      </View>

      {jobList.length === 0 ? (
        <EmptyState
          icon={Truck}
          title="No routes yet"
          subtitle="Browse available jobs and accept one to get started"
          ctaLabel="Find Jobs"
          ctaOnPress={() => router.push('/(app)/jobs')}
        />
      ) : (
        <FlatList
          data={jobList}
          keyExtractor={keyExtractor}
          renderItem={({ item, index }) => (
            <StaggeredItem index={index}>
              <RouteCard job={item} onPress={() => router.push(`/(app)/queue/${item.id}`)} />
            </StaggeredItem>
          )}
          contentContainerStyle={[styles.listContent, { paddingHorizontal: spacing.xl, paddingBottom: spacing.xxl, gap: spacing.md }]}
          showsVerticalScrollIndicator={false}
        />
      )}
    </View>
  );
}

const RouteCard = React.memo(function RouteCard({ job, onPress }: { job: JobDto; onPress: () => void }) {
  const { colors, spacing, radius, shadow, typography, iconSize } = useTheme();
  const statusConfig = useStatusConfig();
  const config = statusConfig[job.status] ?? statusConfig['ACCEPTED'];

  return (
    <AnimatedPressable
      onPress={onPress}
      style={[
        styles.card,
        { backgroundColor: colors.surface, borderRadius: radius.lg, padding: spacing.lg, gap: spacing.sm },
        shadow.sm,
      ]}
      accessibilityRole="button"
      accessibilityLabel={`Route: ${job.pickupAddress}, ${formatCurrency(job.payAmount)}, ${config.label}`}
    >
      <View style={styles.cardHeader}>
        <View
          style={[
            styles.statusBadge,
            {
              backgroundColor: colors.surfaceSecondary,
              borderRadius: radius.xl,
              paddingHorizontal: spacing.sm + 2,
              paddingVertical: spacing.xs + 1,
              gap: spacing.sm - 2,
            },
          ]}
          accessibilityLabel={`Status: ${config.label}`}
        >
          <View style={[styles.statusDot, { backgroundColor: config.dot }]} />
          <Text style={[typography.caption, { color: config.color, fontWeight: '700' }]}>{config.label}</Text>
        </View>
        <Text
          style={[typography.cardPay, { color: colors.text }]}
          accessibilityLabel={`Pay: ${formatCurrency(job.payAmount)}`}
        >
          {formatCurrency(job.payAmount)}
        </Text>
      </View>

      <View style={[styles.addressRow, { gap: spacing.sm - 2 }]}>
        <MapPin size={iconSize.inline} color={colors.textSecondary} />
        <Text
          style={[typography.body, { flex: 1, color: colors.textSecondary }]}
          numberOfLines={1}
          accessibilityLabel={`Pickup: ${job.pickupAddress}`}
        >
          {job.pickupAddress}
        </Text>
      </View>

      <View style={styles.cardFooter}>
        <View style={[styles.timeRow, { gap: spacing.xs + 1 }]}>
          <Clock size={iconSize.inline - 2} color={colors.textMuted} />
          <Text
            style={[typography.caption, { color: colors.textMuted }]}
            accessibilityLabel={`Schedule: ${formatTimeRange(job.scheduledStart, job.scheduledEnd)}`}
          >
            {formatTimeRange(job.scheduledStart, job.scheduledEnd)}
          </Text>
        </View>
        <ChevronRight size={iconSize.inline} color={colors.textMuted} accessibilityElementsHidden />
      </View>
    </AnimatedPressable>
  );
}, (prev, next) => prev.job.id === next.job.id && prev.job.status === next.job.status);

const styles = StyleSheet.create({
  safe: { flex: 1 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' },
  listContent: {},
  card: {},
  cardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  statusBadge: { flexDirection: 'row', alignItems: 'center' },
  statusDot: { width: 7, height: 7, borderRadius: 4 },
  addressRow: { flexDirection: 'row', alignItems: 'center' },
  cardFooter: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  timeRow: { flexDirection: 'row', alignItems: 'center' },
});
