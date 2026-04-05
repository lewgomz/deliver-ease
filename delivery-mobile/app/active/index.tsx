import { useEffect, useState, useMemo } from 'react';
import { ScrollView, View, Text, StyleSheet, Pressable, Alert, ActivityIndicator } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { MapPin, Package, CheckCircle, SkipForward, ChevronLeft, ChevronRight, Flag, ArrowDownNarrowWide } from 'lucide-react-native';
import { useActiveJobStore } from '@/stores/activeJobStore';
import { useNotificationStore } from '../../src/stores/notificationStore';
import { useTheme } from '../../src/theme';
import { jobsApi } from '@/api/jobs.api';
import { useJob } from '@/hooks/useJobs';
import { useLocation } from '@/hooks/useLocation';
import { useStopRanking } from '@/hooks/useStopRanking';
import { StaggeredItem } from '@/components/animated/StaggeredList';
import { AnimatedPressable } from '@/components/animated/AnimatedPressable';
import { ConfirmationSheet } from '../../src/components/ConfirmationSheet';
import type { StopDto } from 'delivery-shared';

type StopStatus = 'completed' | 'skipped' | 'current' | 'pending';

export default function ActiveJobScreen() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { colors, spacing, radius, shadow, typography, iconSize, buttonHeight } = useTheme();
  const { jobId, stops, currentStopId, completedStopIds, skippedStopIds } = useActiveJobStore();
  const [sortNearest, setSortNearest] = useState(false);
  const [showCompleteSheet, setShowCompleteSheet] = useState(false);
  const { location } = useLocation();
  const driverCoord = location
    ? { latitude: location.coords.latitude, longitude: location.coords.longitude }
    : null;

  const { rankedStops } = useStopRanking({
    driverLocation: driverCoord,
    stops,
    completedStopIds,
    skippedStopIds,
    enabled: sortNearest,
  });

  const displayStops = useMemo(() => {
    if (!sortNearest || rankedStops.length === 0) return stops;
    // Merge ranked pending stops with completed/skipped stops in original order
    const doneIds = new Set([...completedStopIds, ...skippedStopIds]);
    const doneStops = stops.filter((s) => doneIds.has(s.id));
    const pendingRanked = rankedStops.filter((s) => !doneIds.has(s.id));
    return [...doneStops, ...pendingRanked];
  }, [sortNearest, rankedStops, stops, completedStopIds, skippedStopIds]);
  const { data: job } = useJob(jobId ?? '');

  const { mutate: completeJob, isPending: isCompleting } = useMutation({
    mutationFn: () => jobsApi.complete(jobId!),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['jobs', 'mine'] });
      queryClient.invalidateQueries({ queryKey: ['analytics'] });
      useNotificationStore.getState().addNotification({
        type: 'job_action',
        title: 'Job completed',
        message: 'Great work! Check your earnings.',
        route: `/(app)/completed/${jobId}`,
      });
      router.push('/active/complete');
    },
    onError: (err: unknown) => {
      const msg = err instanceof Error ? err.message : 'Some stops may still be pending.';
      Alert.alert('Cannot Complete', msg);
    },
  });

  const doneCount = completedStopIds.length + skippedStopIds.length;
  const allDone = doneCount === stops.length && stops.length > 0;
  const progress = stops.length > 0 ? doneCount / stops.length : 0;

  const progressWidth = useSharedValue(0);
  useEffect(() => {
    progressWidth.value = withTiming(progress * 100, { duration: 500 });
  }, [progress, progressWidth]);
  const progressStyle = useAnimatedStyle(() => ({
    width: `${progressWidth.value}%` as any,
  }));

  if (!jobId) {
    return (
      <View style={[styles.loadingContainer, { backgroundColor: colors.background }]}>
        <Text style={[typography.body, { color: colors.textSecondary, marginBottom: spacing.xl }]}>
          No active delivery
        </Text>
        <AnimatedPressable
          style={{
            backgroundColor: colors.primary,
            borderRadius: radius.md,
            paddingHorizontal: spacing.xxl,
            paddingVertical: spacing.md,
          }}
          onPress={() => router.replace('/(app)/queue')}
          accessibilityRole="button"
          accessibilityLabel="Back to my routes"
        >
          <Text style={[typography.bodyBold, { color: colors.onPrimary }]}>Back to My Routes</Text>
        </AnimatedPressable>
      </View>
    );
  }

  function getStopStatus(stop: StopDto): StopStatus {
    if (completedStopIds.includes(stop.id)) return 'completed';
    if (skippedStopIds.includes(stop.id)) return 'skipped';
    if (stop.id === currentStopId) return 'current';
    return 'pending';
  }

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.background }]} edges={['top']}>
      {/* Progress header */}
      <View style={[styles.header, { paddingHorizontal: spacing.xl, paddingTop: spacing.xs, paddingBottom: spacing.md }]}>
        <View style={[styles.headerTop, { marginBottom: spacing.sm }]}>
          <View style={[styles.headerLeft, { gap: spacing.sm }]}>
            <Pressable
              onPress={() => router.replace('/(app)')}
              style={styles.backBtn}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel="Back to dashboard"
            >
              <ChevronLeft size={iconSize.nav} color={colors.text} />
            </Pressable>
            <Text
              style={[typography.title, { color: colors.text }]}
              accessibilityRole="header"
            >
              Active Delivery
            </Text>
          </View>
          <View style={[styles.headerActions, { gap: spacing.sm }]}>
            <Pressable
              onPress={() => setSortNearest((v) => !v)}
              style={[
                styles.sortToggle,
                {
                  backgroundColor: sortNearest ? colors.primary : colors.surface,
                  borderColor: sortNearest ? colors.primary : colors.border,
                  borderRadius: radius.lg,
                  paddingHorizontal: spacing.sm + 2,
                  paddingVertical: spacing.xs + 1,
                  gap: spacing.xs,
                },
              ]}
              accessibilityRole="button"
              accessibilityLabel={sortNearest ? 'Sort by nearest: on' : 'Sort by nearest: off'}
              accessibilityState={{ selected: sortNearest }}
            >
              <ArrowDownNarrowWide size={iconSize.inline} color={sortNearest ? colors.onPrimary : colors.textSecondary} />
              <Text style={[typography.caption, { color: sortNearest ? colors.onPrimary : colors.textSecondary, fontWeight: '600' }]}>
                Nearest
              </Text>
            </Pressable>
            <Text
              style={[typography.bodyBold, { color: colors.textSecondary }]}
              accessibilityLabel={`${doneCount} of ${stops.length} stops completed`}
            >
              {doneCount} / {stops.length}
            </Text>
          </View>
        </View>
        <View
          style={[styles.progressTrack, { backgroundColor: colors.border, borderRadius: spacing.xs }]}
          accessibilityRole="progressbar"
          accessibilityValue={{ min: 0, max: stops.length, now: doneCount }}
          accessibilityLabel={`Delivery progress: ${doneCount} of ${stops.length} stops`}
        >
          <Animated.View style={[styles.progressFill, { backgroundColor: colors.primary, borderRadius: spacing.xs }, progressStyle]} />
        </View>
      </View>

      <ScrollView showsVerticalScrollIndicator={false}>
        <View style={[styles.body, { paddingHorizontal: spacing.xl, paddingBottom: spacing.xxl, gap: spacing.sm }]}>
          {displayStops.map((stop, index) => {
            const status = getStopStatus(stop);
            const originalIndex = stops.findIndex((s) => s.id === stop.id);
            const travelTime = sortNearest && 'travelTimeSeconds' in stop
              ? (stop as StopDto & { travelTimeSeconds?: number | null }).travelTimeSeconds
              : undefined;
            return (
              <StaggeredItem key={stop.id} index={index}>
                <StopCard
                  stop={stop}
                  index={originalIndex}
                  status={status}
                  travelTimeSeconds={travelTime}
                  onNavigate={() => router.push(`/active/drive/${stop.id}`)}
                  colors={colors}
                  spacing={spacing}
                  radius={radius}
                  shadow={shadow}
                  typography={typography}
                  iconSize={iconSize}
                />
              </StaggeredItem>
            );
          })}
        </View>
      </ScrollView>

      {allDone && (
        <View
          style={[
            styles.footer,
            {
              borderTopColor: colors.border,
              paddingHorizontal: spacing.xl,
              paddingTop: spacing.md,
              paddingBottom: spacing.xxl + spacing.sm,
            },
          ]}
        >
          <AnimatedPressable
            onPress={() => setShowCompleteSheet(true)}
            disabled={isCompleting}
            style={[
              styles.completeBtn,
              {
                borderRadius: radius.lg,
                height: buttonHeight.standard,
                gap: spacing.sm,
                backgroundColor: colors.success,
                shadowColor: colors.success,
              },
              isCompleting ? [styles.completeBtnDisabled, { backgroundColor: colors.textSecondary }] : undefined,
            ]}
            haptic
            accessibilityRole="button"
            accessibilityLabel={isCompleting ? 'Completing job' : 'Complete job'}
            accessibilityState={{ disabled: isCompleting }}
          >
            <Flag size={iconSize.card} color={colors.onSuccess} />
            <Text style={[typography.subtitle, { color: colors.onPrimary }]}>
              {isCompleting ? 'Completing...' : 'Complete Job'}
            </Text>
          </AnimatedPressable>
        </View>
      )}

      <ConfirmationSheet
        visible={showCompleteSheet}
        title="Complete Job?"
        description="Mark this job as complete."
        confirmLabel="Complete Job"
        confirmVariant="primary"
        onConfirm={() => { setShowCompleteSheet(false); completeJob(); }}
        onCancel={() => setShowCompleteSheet(false)}
      />
    </SafeAreaView>
  );
}

function StopCard({
  stop, index, status, travelTimeSeconds, onNavigate, colors, spacing, radius, shadow, typography, iconSize,
}: {
  stop: StopDto;
  index: number;
  status: StopStatus;
  travelTimeSeconds?: number | null;
  onNavigate: () => void;
  colors: ReturnType<typeof import('../../src/theme').useTheme>['colors'];
  spacing: ReturnType<typeof import('../../src/theme').useTheme>['spacing'];
  radius: ReturnType<typeof import('../../src/theme').useTheme>['radius'];
  shadow: ReturnType<typeof import('../../src/theme').useTheme>['shadow'];
  typography: ReturnType<typeof import('../../src/theme').useTheme>['typography'];
  iconSize: ReturnType<typeof import('../../src/theme').useTheme>['iconSize'];
}) {
  const isCurrent = status === 'current';
  const isCompleted = status === 'completed';
  const isSkipped = status === 'skipped';

  return (
    <View
      style={[
        styles.stopCard,
        { backgroundColor: isCurrent ? colors.primaryLight : colors.surface, borderRadius: radius.lg, overflow: 'hidden' },
        isCurrent ? shadow.lg : shadow.sm,
        isCurrent && { borderWidth: 2, borderColor: colors.primary, borderLeftWidth: 4, borderLeftColor: colors.primary },
      ]}
      accessibilityLabel={`Stop ${index + 1}: ${stop.recipientName}, ${status}`}
    >
      <View style={[styles.stopCardInner, { gap: spacing.md, padding: spacing.lg }]}>
        {/* Step indicator */}
        <View style={[
          styles.stepBubble,
          { backgroundColor: colors.border, borderRadius: 15, width: 30, height: 30, marginTop: 2 },
          isCompleted && { backgroundColor: colors.successAccent },
          isSkipped && { backgroundColor: colors.skippedBg },
          isCurrent && { backgroundColor: colors.primary },
        ]}>
          {isCompleted ? (
            <CheckCircle size={iconSize.inline} color={colors.onSuccess} />
          ) : isSkipped ? (
            <SkipForward size={iconSize.inline - 2} color={colors.skippedText} />
          ) : (
            <Text style={[typography.caption, { color: isCurrent ? colors.onPrimary : colors.textSecondary, fontWeight: '800' }]}>
              {index + 1}
            </Text>
          )}
        </View>

        <View style={[styles.stopInfo, { gap: spacing.xs }]}>
          <Text style={[typography.bodyBold, { color: colors.text }]}>{stop.recipientName}</Text>
          <View style={[styles.stopAddrRow, { gap: spacing.xs }]}>
            <MapPin size={iconSize.inline - 4} color={colors.textMuted} />
            <Text style={[typography.caption, { flex: 1, color: colors.textMuted }]} numberOfLines={1}>{stop.address}</Text>
          </View>
          <View style={[styles.stopMeta, { gap: spacing.xs }]}>
            <Package size={iconSize.inline - 4} color={colors.textMuted} />
            <Text style={[typography.caption, { color: colors.textMuted }]}>
              {stop.totalPackages ?? 0} package{(stop.totalPackages ?? 0) !== 1 ? 's' : ''}
            </Text>
          </View>
        </View>

        {/* Status badge / travel time */}
        {isCompleted ? (
          <View
            style={[styles.doneBadge, { backgroundColor: colors.successLight, borderRadius: spacing.sm + 2, paddingHorizontal: spacing.sm + 1, paddingVertical: spacing.xs }]}
            accessibilityLabel="Completed"
          >
            <Text style={[typography.caption, { color: colors.success, fontWeight: '700' }]}>Done</Text>
          </View>
        ) : isSkipped ? (
          <View
            style={[styles.skippedBadge, { backgroundColor: colors.skippedBg, borderRadius: spacing.sm + 2, paddingHorizontal: spacing.sm + 1, paddingVertical: spacing.xs }]}
            accessibilityLabel="Skipped"
          >
            <Text style={[typography.caption, { color: colors.skippedText, fontWeight: '700' }]}>Skipped</Text>
          </View>
        ) : travelTimeSeconds != null ? (
          <View
            style={[styles.etaBadge, { backgroundColor: colors.primaryLight, borderRadius: spacing.sm + 2, paddingHorizontal: spacing.sm + 1, paddingVertical: spacing.xs }]}
            accessibilityLabel={`${Math.round(travelTimeSeconds / 60)} minutes away`}
          >
            <Text style={[typography.caption, { color: colors.primary, fontWeight: '700' }]}>{Math.round(travelTimeSeconds / 60)}m</Text>
          </View>
        ) : null}
      </View>

      {/* Navigate CTA for current stop */}
      {isCurrent && (
        <Pressable
          onPress={onNavigate}
          style={[styles.navigateBtn, { backgroundColor: colors.primary, paddingVertical: spacing.md, gap: spacing.sm }]}
          accessibilityRole="button"
          accessibilityLabel={`Navigate to stop ${index + 1}: ${stop.recipientName}`}
        >
          <Text style={[typography.bodyBold, { color: colors.onPrimary }]}>Navigate to Stop</Text>
          <ChevronRight size={iconSize.inline} color={colors.onPrimary} />
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  loadingContainer: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  header: {},
  headerTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  headerLeft: { flexDirection: 'row', alignItems: 'center' },
  backBtn: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  headerActions: { flexDirection: 'row', alignItems: 'center' },
  sortToggle: { flexDirection: 'row', alignItems: 'center', borderWidth: 1 },
  progressTrack: { height: 6, overflow: 'hidden' },
  progressFill: { height: '100%' },
  body: {},
  stopCard: {},
  stepBubble: { alignItems: 'center', justifyContent: 'center', flexShrink: 0 },
  stepBubbleCompleted: {},
  stopCardInner: { flexDirection: 'row', alignItems: 'flex-start' },
  stopInfo: { flex: 1 },
  stopAddrRow: { flexDirection: 'row', alignItems: 'center' },
  stopMeta: { flexDirection: 'row', alignItems: 'center' },
  doneBadge: {},
  skippedBadge: {},
  etaBadge: {},
  navigateBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center' },
  footer: { borderTopWidth: 1 },
  completeBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    shadowOpacity: 0.35, shadowRadius: 12, shadowOffset: { width: 0, height: 4 },
  },
  completeBtnDisabled: { shadowOpacity: 0 },
});
