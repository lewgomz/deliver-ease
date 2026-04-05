import React, { useCallback } from 'react';
import { FlatList, View, Text, StyleSheet, Pressable, ActivityIndicator } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { CheckCircle, ChevronLeft, MapPin, Clock, Package, Navigation, DollarSign } from 'lucide-react-native';
import { useCompletedJobs } from '../../../src/hooks/useJobs';
import { useTheme } from '../../../src/theme';
import { formatCurrency, formatDuration, formatRelative } from '../../../src/utils/formatters';
import { StaggeredItem } from '../../../src/components/animated/StaggeredList';
import { AnimatedPressable } from '../../../src/components/animated/AnimatedPressable';
import { EmptyState } from '../../../src/components/EmptyState';
import type { CompletedJobDto } from 'delivery-shared';

export default function CompletedJobsScreen() {
  const { colors, spacing, radius, shadow, typography, iconSize } = useTheme();
  const { completedJobs, isLoading } = useCompletedJobs();
  const router = useRouter();
  const keyExtractor = useCallback((item: CompletedJobDto) => item.id, []);

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.background }]} edges={['top']}>
      {/* Navbar */}
      <View style={[styles.navbar, { paddingHorizontal: spacing.xl, paddingVertical: spacing.md }]}>
        <Pressable
          onPress={() => router.back()}
          style={styles.backBtn}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel="Go back"
        >
          <ChevronLeft size={iconSize.nav} color={colors.text} />
        </Pressable>
        <Text style={[typography.subtitle, { color: colors.text }]}>Completed Jobs</Text>
        <View style={styles.backBtn} />
      </View>

      <View style={[styles.header, { paddingHorizontal: spacing.xl, paddingBottom: spacing.md }]}>
        {!isLoading && (
          <Text style={[typography.caption, { color: colors.textMuted }]}>
            {completedJobs.length} job{completedJobs.length !== 1 ? 's' : ''}
          </Text>
        )}
      </View>

      {isLoading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={colors.primary} />
        </View>
      ) : (
        <FlatList
          data={completedJobs}
          keyExtractor={keyExtractor}
          renderItem={({ item, index }) => (
            <StaggeredItem index={index}>
              <CompletedJobCard job={item} />
            </StaggeredItem>
          )}
          contentContainerStyle={completedJobs.length === 0 ? styles.emptyContainer : [styles.listContent, { paddingHorizontal: spacing.xl, paddingBottom: spacing.xxl, gap: spacing.md }]}
          showsVerticalScrollIndicator={false}
          ListEmptyComponent={
            <EmptyState
              icon={CheckCircle}
              title="No completed jobs"
              subtitle="Jobs you complete will appear here with detailed timing and earnings."
              ctaLabel="Find Jobs"
              ctaOnPress={() => router.push('/(app)/jobs')}
            />
          }
        />
      )}
    </SafeAreaView>
  );
}

const CompletedJobCard = React.memo(function CompletedJobCard({ job }: { job: CompletedJobDto }) {
  const { colors, spacing, radius, shadow, typography, iconSize } = useTheme();
  const router = useRouter();
  const completedStops = job.stops.filter((s) => s.status === 'COMPLETED').length;
  const skippedStops = job.stops.filter((s) => s.status === 'SKIPPED').length;

  return (
    <AnimatedPressable
      onPress={() => router.push(`/(app)/completed/${job.id}`)}
      accessibilityLabel={`Completed job, earned ${formatCurrency(job.payAmount)}, ${job.totalStops} stops`}
      accessibilityRole="button"
      style={[
        styles.card,
        { backgroundColor: colors.surface, borderRadius: radius.lg, padding: spacing.lg },
        shadow.sm,
      ]}
    >
      {/* Top row: earnings + completion time */}
      <View style={[styles.cardTop, { marginBottom: spacing.md }]}>
        <View style={[styles.earningsBadge, { backgroundColor: colors.successLight, borderRadius: radius.md, paddingHorizontal: spacing.md, paddingVertical: spacing.xs }]}>
          <DollarSign size={iconSize.inline - 2} color={colors.success} />
          <Text style={[typography.bodyBold, { color: colors.success }]}>{formatCurrency(job.payAmount)}</Text>
        </View>
        <Text style={[typography.caption, { color: colors.textMuted }]}>
          {job.completedAt ? formatRelative(job.completedAt) : ''}
        </Text>
      </View>

      {/* Address */}
      <View style={[styles.addressRow, { marginBottom: spacing.md, gap: spacing.sm }]}>
        <MapPin size={iconSize.inline} color={colors.textSecondary} />
        <Text style={[typography.body, { flex: 1, color: colors.textSecondary }]} numberOfLines={1}>
          {job.pickupAddress}
        </Text>
      </View>

      {/* Divider */}
      <View style={[styles.divider, { backgroundColor: colors.background, marginBottom: spacing.md }]} />

      {/* Info chips */}
      <View style={[styles.chipsRow, { gap: spacing.sm }]}>
        <View style={[styles.chip, { backgroundColor: colors.successLight, borderRadius: radius.sm, paddingHorizontal: spacing.sm, paddingVertical: spacing.xs, gap: spacing.xs }]}>
          <CheckCircle size={iconSize.inline - 4} color={colors.success} />
          <Text style={[typography.caption, { color: colors.success, fontWeight: '700' }]}>{completedStops} done</Text>
        </View>
        {skippedStops > 0 && (
          <View style={[styles.chip, { backgroundColor: colors.skippedBg, borderRadius: radius.sm, paddingHorizontal: spacing.sm, paddingVertical: spacing.xs, gap: spacing.xs }]}>
            <Text style={[typography.caption, { color: colors.skippedText, fontWeight: '700' }]}>{skippedStops} skipped</Text>
          </View>
        )}
        <View style={[styles.chip, { backgroundColor: colors.primaryLight, borderRadius: radius.sm, paddingHorizontal: spacing.sm, paddingVertical: spacing.xs, gap: spacing.xs }]}>
          <Clock size={iconSize.inline - 4} color={colors.primary} />
          <Text style={[typography.caption, { color: colors.primary, fontWeight: '700' }]}>{formatDuration(job.actualDurationMinutes)}</Text>
        </View>
        <View style={[styles.chip, { backgroundColor: colors.primaryLight, borderRadius: radius.sm, paddingHorizontal: spacing.sm, paddingVertical: spacing.xs, gap: spacing.xs }]}>
          <Package size={iconSize.inline - 4} color={colors.primary} />
          <Text style={[typography.caption, { color: colors.primary, fontWeight: '700' }]}>{job.totalPackages} pkgs</Text>
        </View>
      </View>
    </AnimatedPressable>
  );
}, (prev, next) => prev.job.id === next.job.id);

const styles = StyleSheet.create({
  safe: { flex: 1 },
  navbar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  backBtn: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center' },
  header: {},
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  listContent: {},
  emptyContainer: { flex: 1, paddingHorizontal: 20 },
  card: {},
  cardTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  earningsBadge: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  addressRow: { flexDirection: 'row', alignItems: 'center' },
  divider: { height: 1 },
  chipsRow: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap' },
  chip: { flexDirection: 'row', alignItems: 'center' },
});
