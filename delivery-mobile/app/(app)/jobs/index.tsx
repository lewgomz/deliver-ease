import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { FlatList, RefreshControl, View, Text, StyleSheet, ActivityIndicator, ScrollView, Pressable } from 'react-native';
import { useRouter } from 'expo-router';
import { Clock, MapPin, Package, Navigation, AlertTriangle, Filter, ArrowUpDown } from 'lucide-react-native';
import { useJobs } from '../../../src/hooks/useJobs';
import { useJobTimer } from '../../../src/hooks/useJobTimer';
import { useQueueStore } from '../../../src/stores/queueStore';
import { useNewJobsStore } from '../../../src/stores/newJobsStore';
import { useTheme } from '../../../src/theme';
import { formatCurrency, formatTimeRange, formatDuration } from '../../../src/utils/formatters';
import { StaggeredItem } from '../../../src/components/animated/StaggeredList';
import { AnimatedPressable } from '../../../src/components/animated/AnimatedPressable';
import { JobSortField, SortOrder } from 'delivery-shared';
import type { JobDto } from 'delivery-shared';

type TimeFilter = 'all' | 'next2h' | 'next4h' | 'today';
type DurationFilter = 'all' | 'short' | 'medium' | 'long';

interface SortOption {
  key: JobSortField;
  order: SortOrder;
  label: string;
}

const TIME_OPTIONS: { key: TimeFilter; label: string }[] = [
  { key: 'all', label: 'Any Time' },
  { key: 'next2h', label: 'Next 2h' },
  { key: 'next4h', label: 'Next 4h' },
  { key: 'today', label: 'Today' },
];

const DURATION_OPTIONS: { key: DurationFilter; label: string }[] = [
  { key: 'all', label: 'Any Length' },
  { key: 'short', label: '< 1h' },
  { key: 'medium', label: '1-2h' },
  { key: 'long', label: '2h+' },
];

const SORT_OPTIONS: SortOption[] = [
  { key: JobSortField.SCHEDULED_START, order: SortOrder.ASC, label: 'Soonest' },
  { key: JobSortField.PAY_AMOUNT, order: SortOrder.DESC, label: 'Highest Pay' },
  { key: JobSortField.DURATION, order: SortOrder.ASC, label: 'Shortest' },
  { key: JobSortField.EXPIRES_AT, order: SortOrder.ASC, label: 'Expiring Soon' },
];

export default function JobsScreen() {
  const { colors, spacing, radius, typography, iconSize } = useTheme();
  const [timeFilter, setTimeFilter] = useState<TimeFilter>('all');
  const [durationFilter, setDurationFilter] = useState<DurationFilter>('all');
  const [selectedSort, setSelectedSort] = useState<SortOption>(SORT_OPTIONS[0]);
  const [showFilters, setShowFilters] = useState(false);
  const [showSort, setShowSort] = useState(false);

  const resetBadge = useNewJobsStore((s) => s.resetBadge);
  useEffect(() => { resetBadge(); }, [resetBadge]);

  const { jobs, isLoading, isFetching, invalidate } = useJobs({
    sortBy: selectedSort.key,
    sortOrder: selectedSort.order,
  });

  const filteredJobs = useMemo(() => {
    const now = new Date();
    return jobs.filter((job) => {
      // Time filter
      if (timeFilter !== 'all') {
        const start = new Date(job.scheduledStart);
        if (timeFilter === 'next2h' && start.getTime() > now.getTime() + 2 * 3600000) return false;
        if (timeFilter === 'next4h' && start.getTime() > now.getTime() + 4 * 3600000) return false;
        if (timeFilter === 'today' && start.toDateString() !== now.toDateString()) return false;
      }
      // Duration filter
      if (durationFilter !== 'all') {
        const mins = job.estimatedDurationMinutes;
        if (durationFilter === 'short' && mins >= 60) return false;
        if (durationFilter === 'medium' && (mins < 60 || mins > 120)) return false;
        if (durationFilter === 'long' && mins <= 120) return false;
      }
      return true;
    });
  }, [jobs, timeFilter, durationFilter]);

  const hasActiveFilters = timeFilter !== 'all' || durationFilter !== 'all';
  const keyExtractor = useCallback((item: JobDto) => item.id, []);

  return (
    <View style={[styles.safe, { backgroundColor: colors.background }]}>
      <View style={[styles.header, { paddingHorizontal: spacing.xl, paddingTop: spacing.xs, paddingBottom: spacing.md }]}>
        <Text style={[typography.label, { color: colors.textMuted }]}>AVAILABLE JOBS</Text>
        {!isLoading && (
          <Text style={[typography.caption, { color: colors.textMuted }]}>
            {hasActiveFilters ? `${filteredJobs.length} of ${jobs.length}` : `${jobs.length} near you`}
          </Text>
        )}
      </View>

      {/* Toggle icons row */}
      <View style={[styles.toggleRow, { paddingHorizontal: spacing.xl, paddingBottom: spacing.sm, gap: spacing.sm }]}>
        <Pressable
          onPress={() => { setShowFilters((v) => !v); setShowSort(false); }}
          style={[
            styles.toggleBtn,
            {
              backgroundColor: showFilters || hasActiveFilters ? colors.primary : colors.surface,
              borderColor: showFilters || hasActiveFilters ? colors.primary : colors.border,
              borderRadius: radius.md,
              width: 44,
              height: 44,
            },
          ]}
          accessibilityLabel={showFilters ? 'Hide filters' : 'Show filters'}
          accessibilityRole="button"
          accessibilityHint="Filters jobs by time window and duration"
        >
          <Filter size={iconSize.card} color={showFilters || hasActiveFilters ? '#fff' : colors.textSecondary} />
        </Pressable>
        <Pressable
          onPress={() => { setShowSort((v) => !v); setShowFilters(false); }}
          style={[
            styles.toggleBtn,
            {
              backgroundColor: showSort ? colors.primary : colors.surface,
              borderColor: showSort ? colors.primary : colors.border,
              borderRadius: radius.md,
              width: 44,
              height: 44,
            },
          ]}
          accessibilityLabel={showSort ? 'Hide sort options' : 'Show sort options'}
          accessibilityRole="button"
          accessibilityHint="Sorts jobs by time, pay, duration, or expiry"
        >
          <ArrowUpDown size={iconSize.card} color={showSort ? '#fff' : colors.textSecondary} />
        </Pressable>
        {hasActiveFilters && !showFilters && (
          <Pressable
            onPress={() => { setTimeFilter('all'); setDurationFilter('all'); }}
            style={[styles.clearInlineBtn, { borderRadius: radius.md, paddingHorizontal: spacing.md, height: 44, borderColor: colors.border, backgroundColor: colors.surface }]}
            accessibilityLabel="Clear filters"
            accessibilityRole="button"
          >
            <Text style={[typography.caption, { color: colors.error, fontWeight: '600' }]}>Clear</Text>
          </Pressable>
        )}
        {selectedSort.key !== JobSortField.SCHEDULED_START && !showSort && (
          <View style={[styles.sortLabel, { backgroundColor: colors.primaryLight, borderRadius: radius.md, paddingHorizontal: spacing.md, height: 44 }]}>
            <Text style={[typography.caption, { color: colors.primary, fontWeight: '700' }]}>{selectedSort.label}</Text>
          </View>
        )}
      </View>

      {/* Filter chips (collapsible) */}
      {showFilters && (
        <View style={[styles.filtersWrap, { paddingBottom: spacing.sm }]}>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={[styles.filtersRow, { paddingHorizontal: spacing.xl, gap: spacing.sm - 2, alignItems: 'center' }]}
          >
            {TIME_OPTIONS.map((opt) => (
              <Pressable
                key={opt.key}
                onPress={() => setTimeFilter(opt.key)}
                accessibilityLabel={`Filter by ${opt.label}`}
                accessibilityRole="button"
                hitSlop={{ top: 8, bottom: 8, left: 4, right: 4 }}
                style={[
                  styles.filterChip,
                  {
                    backgroundColor: colors.surface,
                    borderColor: colors.border,
                    paddingHorizontal: spacing.md,
                    paddingVertical: spacing.sm - 2,
                    borderRadius: radius.xl,
                    minHeight: 44,
                    justifyContent: 'center',
                  },
                  timeFilter === opt.key && { backgroundColor: colors.primary, borderColor: colors.primary },
                ]}
              >
                <Text style={[
                  typography.bodyBold,
                  styles.filterChipText,
                  { color: colors.textSecondary },
                  timeFilter === opt.key && { color: colors.background },
                ]}>
                  {opt.label}
                </Text>
              </Pressable>
            ))}
            <View style={[styles.filterDivider, { backgroundColor: colors.border }]} />
            {DURATION_OPTIONS.map((opt) => (
              <Pressable
                key={opt.key}
                onPress={() => setDurationFilter(opt.key)}
                accessibilityLabel={`Filter by duration ${opt.label}`}
                accessibilityRole="button"
                hitSlop={{ top: 8, bottom: 8, left: 4, right: 4 }}
                style={[
                  styles.filterChip,
                  {
                    backgroundColor: colors.surface,
                    borderColor: colors.border,
                    paddingHorizontal: spacing.md,
                    paddingVertical: spacing.sm - 2,
                    borderRadius: radius.xl,
                    minHeight: 44,
                    justifyContent: 'center',
                  },
                  durationFilter === opt.key && { backgroundColor: colors.primary, borderColor: colors.primary },
                ]}
              >
                <Text style={[
                  typography.bodyBold,
                  styles.filterChipText,
                  { color: colors.textSecondary },
                  durationFilter === opt.key && { color: colors.background },
                ]}>
                  {opt.label}
                </Text>
              </Pressable>
            ))}
          </ScrollView>
        </View>
      )}

      {/* Sort controls (collapsible) */}
      {showSort && (
        <View style={[styles.sortWrap, { paddingBottom: spacing.sm }]}>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={[styles.filtersRow, { paddingHorizontal: spacing.xl, gap: spacing.sm - 2, alignItems: 'center' }]}
          >
            {SORT_OPTIONS.map((opt) => {
              const isActive = selectedSort.key === opt.key && selectedSort.order === opt.order;
              return (
                <Pressable
                  key={`${opt.key}-${opt.order}`}
                  onPress={() => setSelectedSort(opt)}
                  accessibilityLabel={`Sort by ${opt.label}`}
                  accessibilityRole="button"
                  hitSlop={{ top: 8, bottom: 8, left: 4, right: 4 }}
                  style={[
                    styles.filterChip,
                    {
                      backgroundColor: colors.surface,
                      borderColor: colors.border,
                      paddingHorizontal: spacing.md,
                      paddingVertical: spacing.sm - 2,
                      borderRadius: radius.xl,
                      minHeight: 44,
                      justifyContent: 'center',
                    },
                    isActive && { backgroundColor: colors.primary, borderColor: colors.primary },
                  ]}
                >
                  <Text style={[
                    typography.bodyBold,
                    styles.filterChipText,
                    { color: colors.textSecondary },
                    isActive && { color: colors.background },
                  ]}>
                    {opt.label}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>
        </View>
      )}

      {isLoading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={colors.primary} />
        </View>
      ) : (
        <FlatList
          data={filteredJobs}
          keyExtractor={keyExtractor}
          renderItem={({ item, index }) => (
            <StaggeredItem index={index}>
              <JobCard job={item} />
            </StaggeredItem>
          )}
          refreshControl={
            <RefreshControl refreshing={isFetching} onRefresh={invalidate} tintColor={colors.primary} />
          }
          contentContainerStyle={filteredJobs.length === 0 ? styles.emptyContainer : styles.listContent}
          ListEmptyComponent={
            <EmptyState
              hasFilters={hasActiveFilters}
              onClear={() => { setTimeFilter('all'); setDurationFilter('all'); }}
            />
          }
          showsVerticalScrollIndicator={false}
        />
      )}
    </View>
  );
}

const JobCard = React.memo(function JobCard({ job }: { job: JobDto }) {
  const { colors, spacing, radius, typography, iconSize } = useTheme();
  const router = useRouter();
  const { formatted, isUrgent, isExpired } = useJobTimer(job.expiresAt);
  const wouldOverlap = useQueueStore((s) => s.wouldOverlap);
  const hasConflict = wouldOverlap(job);
  const isRecentJob = useNewJobsStore((s) => s.recentJobIds.has(job.id));

  if (isExpired) return null;

  return (
    <AnimatedPressable
      onPress={() => router.push(`/(app)/jobs/${job.id}`)}
      accessibilityLabel={`Job paying ${formatCurrency(job.payAmount)}, ${job.totalStops} stops, expires ${formatted}`}
      accessibilityRole="button"
      style={[
        styles.card,
        {
          backgroundColor: colors.surface,
          borderRadius: radius.xl + 2,
          padding: spacing.lg + 2,
        },
        hasConflict && { backgroundColor: colors.warningLight, borderWidth: 1, borderColor: colors.warning },
        isRecentJob && { borderWidth: 2, borderColor: colors.primary, backgroundColor: colors.primaryLight },
      ]}
    >
      {/* Status row: grouped conflict + timer badges */}
      {(hasConflict || isUrgent) && (
        <View style={[
          styles.statusRow,
          {
            backgroundColor: hasConflict ? colors.warningLight : 'transparent',
            borderRadius: radius.sm,
            paddingHorizontal: hasConflict ? spacing.md - 2 : 0,
            paddingVertical: hasConflict ? spacing.sm - 2 : 0,
            marginBottom: spacing.sm,
          },
        ]}>
          {/* Primary badge: most urgent wins */}
          {isUrgent ? (
            <View style={styles.statusBadge}>
              <Clock size={iconSize.inline - 4} color={colors.error} />
              <Text style={[typography.bodyBold, styles.conflictText, { color: colors.error }]}>
                Expires {formatted}
              </Text>
            </View>
          ) : hasConflict ? (
            <View style={styles.statusBadge}>
              <AlertTriangle size={iconSize.inline - 4} color={colors.warning} />
              <Text style={[typography.bodyBold, styles.conflictText, { color: colors.warning }]}>
                Time conflict
              </Text>
            </View>
          ) : null}
          {/* Secondary badge */}
          {isUrgent && hasConflict && (
            <View style={styles.statusBadge}>
              <AlertTriangle size={iconSize.inline - 5} color={colors.warning} />
              <Text style={[typography.caption, { color: colors.warning, fontWeight: '600' }]}>
                Conflict
              </Text>
            </View>
          )}
          {!isUrgent && hasConflict && (
            <View style={styles.statusBadge}>
              <Clock size={iconSize.inline - 5} color={colors.textMuted} />
              <Text style={[typography.caption, { color: colors.textMuted, fontWeight: '600' }]}>
                {formatted}
              </Text>
            </View>
          )}
        </View>
      )}

      {/* Pay hero */}
      <View style={[styles.cardTop, { marginBottom: spacing.md - 2 }]}>
        <Text style={[typography.cardPay, { color: colors.text, letterSpacing: -1 }]}>
          {formatCurrency(job.payAmount)}
        </Text>
        {!isUrgent && !hasConflict && (
          <View style={[
            styles.timerBadge,
            {
              backgroundColor: colors.successLight,
              borderRadius: radius.xl,
              paddingHorizontal: spacing.md - 2,
              paddingVertical: spacing.xs + 1,
            },
          ]}>
            <Clock size={iconSize.inline - 5} color={colors.success} />
            <Text style={[typography.bodyBold, styles.timerText, { color: colors.success }]}>
              {formatted}
            </Text>
          </View>
        )}
      </View>

      {/* Pickup address */}
      <View style={[styles.addressRow, { marginBottom: spacing.lg - 2, gap: spacing.sm - 2 }]}>
        <MapPin size={iconSize.inline - 3} color={colors.textSecondary} />
        <Text style={[typography.body, styles.addressText, { color: colors.textSecondary }]} numberOfLines={1}>
          {job.pickupAddress}
        </Text>
      </View>

      {/* Divider */}
      <View style={[styles.divider, { backgroundColor: colors.background, marginBottom: spacing.md }]} />

      {/* Info chips */}
      <View style={[styles.chipsRow, { gap: spacing.sm }]}>
        <InfoChip icon={<Navigation size={iconSize.inline - 3} color={colors.primary} />} label={`${job.totalStops} stops`} />
        <InfoChip icon={<Package size={iconSize.inline - 3} color={colors.primary} />} label={`${job.totalPackages} pkgs`} />
        <InfoChip icon={<Clock size={iconSize.inline - 3} color={colors.primary} />} label={formatDuration(job.estimatedDurationMinutes)} />
        <Text style={[typography.caption, styles.timeRange, { color: colors.textMuted }]}>
          {formatTimeRange(job.scheduledStart, job.scheduledEnd)}
        </Text>
      </View>
    </AnimatedPressable>
  );
}, (prev, next) => prev.job.id === next.job.id && prev.job.status === next.job.status);

function InfoChip({ icon, label }: { icon: React.ReactNode; label: string }) {
  const { colors, spacing, radius, typography } = useTheme();
  return (
    <View style={[
      styles.chip,
      {
        backgroundColor: colors.primaryLight,
        borderRadius: radius.sm,
        paddingHorizontal: spacing.sm,
        paddingVertical: spacing.xs,
        gap: spacing.xs,
      },
    ]}>
      {icon}
      <Text style={[typography.bodyBold, styles.chipText, { color: colors.primary, fontSize: 12 }]}>{label}</Text>
    </View>
  );
}

function EmptyState({ hasFilters, onClear }: { hasFilters?: boolean; onClear?: () => void }) {
  const { colors, spacing, radius, typography } = useTheme();
  return (
    <View style={styles.emptyState}>
      <View style={[
        styles.emptyCard,
        {
          backgroundColor: colors.surface,
          borderRadius: radius.xl + 2,
          padding: spacing.xxxl,
        },
      ]}>
        <View style={[
          styles.emptyIconWrap,
          {
            backgroundColor: colors.primaryLight,
            borderRadius: spacing.xxxl,
            marginBottom: spacing.lg,
          },
        ]}>
          <Text style={styles.emptyEmoji}>{hasFilters ? '🔎' : '🔍'}</Text>
        </View>
        <Text style={[typography.cardTitle, { color: colors.text, marginBottom: spacing.sm }]}>
          {hasFilters ? 'No matching jobs' : 'No jobs available'}
        </Text>
        <Text style={[typography.body, { color: colors.textMuted, textAlign: 'center' }]}>
          {hasFilters
            ? 'Try adjusting your filters or check back later.'
            : 'New delivery jobs appear here as they become available. Pull down to refresh.'}
        </Text>
        {hasFilters && onClear && (
          <Pressable
            onPress={onClear}
            accessibilityLabel="Clear all filters"
            accessibilityRole="button"
            style={[
              styles.clearFiltersBtn,
              {
                backgroundColor: colors.primaryLight,
                marginTop: spacing.sm,
                paddingHorizontal: spacing.xl,
                paddingVertical: spacing.md - 2,
                borderRadius: radius.md,
                minHeight: 44,
                justifyContent: 'center',
              },
            ]}
          >
            <Text style={[typography.bodyBold, { color: colors.primary }]}>Clear Filters</Text>
          </Pressable>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'baseline',
  },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  listContent: { paddingHorizontal: 20, paddingBottom: 24, gap: 12 },
  emptyContainer: { flex: 1, paddingHorizontal: 20 },
  card: {
    shadowColor: '#000',
    shadowOpacity: 0.06,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 2 },
    elevation: 2,
  },
  conflictBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  conflictText: {},
  cardTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  timerBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  timerText: {},
  addressRow: { flexDirection: 'row', alignItems: 'center' },
  addressText: { flex: 1 },
  divider: { height: 1 },
  chipsRow: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap' },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  chipText: {},
  timeRange: { marginLeft: 'auto' },
  // Toggle row
  toggleRow: { flexDirection: 'row', alignItems: 'center' },
  toggleBtn: { alignItems: 'center', justifyContent: 'center', borderWidth: 1 },
  clearInlineBtn: { alignItems: 'center', justifyContent: 'center', borderWidth: 1 },
  sortLabel: { alignItems: 'center', justifyContent: 'center' },
  // Filters
  filtersWrap: {},
  sortWrap: {},
  filtersRow: {},
  filterChip: {
    borderWidth: 1,
  },
  filterChipText: { fontSize: 12 },
  filterDivider: { width: 1, height: 16 },
  clearFiltersBtn: {
    alignItems: 'center',
  },
  emptyState: { flex: 1, justifyContent: 'flex-start', alignItems: 'center', paddingTop: 60 },
  emptyCard: {
    alignItems: 'center',
    marginHorizontal: 8,
    width: '100%',
    shadowColor: '#000',
    shadowOpacity: 0.04,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 2 },
    elevation: 1,
  },
  emptyIconWrap: {
    width: 64,
    height: 64,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyEmoji: { fontSize: 28 },
});
