import { useState } from 'react';
import { ScrollView, View, Text, StyleSheet, Pressable, ActivityIndicator } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { ChevronLeft, MapPin, Clock, Navigation, Package, Play, Trash2, ArrowRight, AlertTriangle } from 'lucide-react-native';
import { useJob } from '../../../src/hooks/useJobs';
import { useActiveJobStore } from '../../../src/stores/activeJobStore';
import { useQueueStore } from '../../../src/stores/queueStore';
import { useTheme } from '../../../src/theme';
import { jobsApi } from '../../../src/api/jobs.api';
import { formatCurrency, formatTimeRange, formatDuration } from '../../../src/utils/formatters';
import { getErrorMessage } from '../../../src/utils/errorHandler';
import { showSuccessToast, showErrorToast } from '../../../src/utils/toast';
import { useNotificationStore } from '../../../src/stores/notificationStore';
import { AnimatedPressable } from '../../../src/components/animated/AnimatedPressable';
import { FadeInView } from '../../../src/components/animated/FadeInView';
import { ConfirmationSheet } from '../../../src/components/ConfirmationSheet';
import type { JobDetailDto, StopDto, PackageDto } from 'delivery-shared';

export default function QueueJobDetailScreen() {
  const { colors, spacing, radius, shadow, typography, iconSize, buttonHeight } = useTheme();
  const { jobId } = useLocalSearchParams<{ jobId: string }>();
  const router = useRouter();
  const queryClient = useQueryClient();
  const initJob = useActiveJobStore((s) => s.initJob);
  const removeJob = useQueueStore((s) => s.removeJob);
  const updateJob = useQueueStore((s) => s.updateJob);
  const [showCancelSheet, setShowCancelSheet] = useState(false);

  const { data: job, isLoading } = useJob(jobId);

  const { mutate: startJob, isPending: isStarting } = useMutation({
    mutationFn: () => jobsApi.start(jobId),
    onSuccess: () => {
      const detail = job as JobDetailDto;
      const stopsData = detail.stops ?? [];
      const packagesMap: Record<string, PackageDto[]> = {};
      initJob(jobId, stopsData, packagesMap, detail.payAmount);
      updateJob(job as unknown as import('delivery-shared').JobDto);
      queryClient.invalidateQueries({ queryKey: ['jobs', 'mine'] });
      queryClient.invalidateQueries({ queryKey: ['analytics'] });
      showSuccessToast('Route Started', 'Navigate to your first stop');
      useNotificationStore.getState().addNotification({
        type: 'job_action',
        title: 'Route started',
        message: 'Navigate to your first stop',
        route: '/active',
      });
      router.push('/active');
    },
    onError: (err) => {
      showErrorToast('Failed to Start', getErrorMessage(err));
    },
  });

  const { mutate: cancelJob, isPending: isCancelling } = useMutation({
    mutationFn: () => jobsApi.cancel(jobId),
    onSuccess: () => {
      removeJob(jobId);
      queryClient.invalidateQueries({ queryKey: ['jobs', 'mine'] });
      queryClient.invalidateQueries({ queryKey: ['jobs', 'available'] });
      queryClient.invalidateQueries({ queryKey: ['analytics'] });
      showSuccessToast('Route Dropped', 'Job released back to the pool');
      useNotificationStore.getState().addNotification({
        type: 'job_action',
        title: 'Job dropped',
        message: 'Job released back to the pool',
        route: '/(app)/jobs',
      });
      router.back();
    },
    onError: (err) => {
      showErrorToast('Failed to Drop', getErrorMessage(err));
    },
  });

  if (isLoading) {
    return (
      <View style={[styles.loadingContainer, { backgroundColor: colors.background }]}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  if (!job) return null;
  const detail = job as JobDetailDto;
  const stops = detail.stops ?? [];
  const isInProgress = detail.status === 'IN_PROGRESS';
  const isExpired = new Date(detail.scheduledEnd) < new Date();

  function continueRoute() {
    const stopsData = detail.stops ?? [];
    const packagesMap: Record<string, PackageDto[]> = {};
    initJob(jobId, stopsData, packagesMap);
    router.push('/active');
  }

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.background }]} edges={['top']}>
      <View style={[styles.navbar, { paddingHorizontal: spacing.xl, paddingVertical: spacing.md }]}>
        <Pressable
          onPress={() => router.back()}
          style={[styles.backBtn, { minWidth: 44, minHeight: 44 }]}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel="Go back"
        >
          <ChevronLeft size={iconSize.nav} color={colors.text} />
        </Pressable>
        <Text style={[typography.subtitle, { color: colors.text }]}>Route Details</Text>
        <View style={styles.backBtn} />
      </View>

      <ScrollView showsVerticalScrollIndicator={false}>
        <View style={[styles.body, { paddingHorizontal: spacing.xl, paddingBottom: spacing.lg, gap: spacing.md }]}>
          {/* Pay hero - white text on blue bg */}
          <View style={[styles.payCard, { backgroundColor: colors.earningsCardBg, borderRadius: radius.xl, padding: spacing.xxl }]}>
            <Text style={[typography.label, { color: colors.earningsCardMuted }]}>Route Pay</Text>
            <Text style={[styles.payAmount, { color: colors.earningsCardText, marginTop: spacing.xs }]}>{formatCurrency(detail.payAmount)}</Text>
            <Text style={[typography.body, { color: colors.earningsCardMuted, marginTop: spacing.sm }]}>
              {formatTimeRange(detail.scheduledStart, detail.scheduledEnd)}
            </Text>
          </View>

          {/* Summary stats */}
          <View
            style={[
              styles.statsCard,
              { backgroundColor: colors.surface, borderRadius: radius.lg },
              shadow.sm,
            ]}
            accessibilityRole="summary"
            accessibilityLabel="Route statistics"
          >
            <StatItem icon={<Navigation size={iconSize.inline} color={colors.primary} />} value={String(detail.totalStops)} label="Stops" />
            <View style={[styles.statDivider, { backgroundColor: colors.background }]} />
            <StatItem icon={<Package size={iconSize.inline} color={colors.primary} />} value={String(detail.totalPackages)} label="Packages" />
            <View style={[styles.statDivider, { backgroundColor: colors.background }]} />
            <StatItem icon={<Clock size={iconSize.inline} color={colors.primary} />} value={formatDuration(detail.estimatedDurationMinutes)} label="Duration" />
          </View>

          {/* Pickup */}
          <View
            style={[
              styles.sectionCard,
              { backgroundColor: colors.surface, borderRadius: radius.lg, padding: spacing.lg },
              shadow.sm,
            ]}
          >
            <View style={[styles.iconRow, { gap: spacing.md }]}>
              <View
                style={[
                  styles.iconBox,
                  { backgroundColor: colors.primaryLight, borderRadius: spacing.sm + 2, width: 36, height: 36 },
                ]}
                accessibilityLabel="Pickup location icon"
              >
                <MapPin size={iconSize.inline} color={colors.primary} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[typography.label, { color: colors.textMuted, marginBottom: spacing.xs }]}>Pickup Location</Text>
                <Text style={[typography.bodyBold, { color: colors.text }]}>{detail.pickupAddress}</Text>
              </View>
            </View>
          </View>

          {/* Stop preview */}
          {stops.length > 0 && (
            <View
              style={[
                styles.stopsCard,
                { backgroundColor: colors.surface, borderRadius: radius.lg, padding: spacing.lg },
                shadow.sm,
              ]}
              accessibilityLabel="Stop preview list"
            >
              <Text style={[typography.label, { color: colors.textSecondary, marginBottom: spacing.md }]}>Stop Preview</Text>
              {stops.slice(0, 4).map((stop: StopDto, i: number) => (
                <View
                  key={stop.id}
                  style={[
                    styles.stopRow,
                    { gap: spacing.md, paddingVertical: spacing.sm },
                    i < Math.min(stops.length, 4) - 1 && [styles.stopRowBorder, { borderBottomColor: colors.background }],
                  ]}
                  accessibilityLabel={`Stop ${i + 1}: ${stop.recipientName}, ${stop.address}`}
                >
                  <View
                    style={[
                      styles.stopNum,
                      { backgroundColor: colors.primaryLight, borderRadius: 13 },
                    ]}
                  >
                    <Text style={[typography.caption, { color: colors.primary, fontWeight: '700' }]}>{i + 1}</Text>
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={[typography.bodyBold, { color: colors.text }]}>{stop.recipientName}</Text>
                    <Text style={[typography.caption, { color: colors.textMuted, marginTop: 1 }]} numberOfLines={1}>{stop.address}</Text>
                  </View>
                  <Text style={[typography.caption, { color: colors.textSecondary, fontWeight: '600' }]}>{stop.totalPackages ?? 0} pkg</Text>
                </View>
              ))}
              {stops.length > 4 && (
                <Text style={[typography.caption, { color: colors.textMuted, textAlign: 'center', marginTop: spacing.md }]}>
                  +{stops.length - 4} more stops
                </Text>
              )}
            </View>
          )}
        </View>
      </ScrollView>

      {/* Action footer */}
      <View
        style={[
          styles.footer,
          {
            backgroundColor: colors.background,
            borderTopColor: colors.border,
            paddingHorizontal: spacing.xl,
            paddingTop: spacing.md,
            paddingBottom: spacing.xxl + spacing.sm,
            gap: spacing.sm,
          },
        ]}
      >
        {isExpired && !isInProgress && (
          <View
            style={[
              styles.expiredBanner,
              { backgroundColor: colors.warningLight, borderRadius: radius.md, padding: spacing.md, marginBottom: spacing.xs, gap: spacing.sm },
            ]}
            accessibilityRole="alert"
            accessibilityLabel="Route expired warning"
          >
            <AlertTriangle size={iconSize.inline} color={colors.warningBannerText} />
            <Text style={[typography.caption, { flex: 1, color: colors.warningBannerText, lineHeight: 18 }]}>
              This route has expired. Drop it to free your schedule.
            </Text>
          </View>
        )}

        {isInProgress ? (
          <Pressable
            onPress={continueRoute}
            style={[
              styles.continueBtn,
              { borderRadius: radius.lg, height: buttonHeight.standard, gap: spacing.sm, backgroundColor: colors.success, shadowColor: colors.success, shadowOpacity: 0.35, shadowRadius: 12, shadowOffset: { width: 0, height: 4 } },
            ]}
            accessibilityRole="button"
            accessibilityLabel="Continue route"
          >
            <ArrowRight size={iconSize.card} color={colors.onSuccess} />
            <Text style={[typography.subtitle, { color: colors.onSuccess }]}>Continue Route</Text>
          </Pressable>
        ) : (
          <Pressable
            onPress={() => startJob()}
            disabled={isStarting || isCancelling || isExpired}
            style={[
              styles.startBtn,
              { borderRadius: radius.lg, height: buttonHeight.standard, gap: spacing.sm, backgroundColor: colors.primary, shadowColor: colors.primary, shadowOpacity: 0.35, shadowRadius: 12, shadowOffset: { width: 0, height: 4 } },
              (isStarting || isCancelling || isExpired) && [styles.startBtnDisabled, { backgroundColor: colors.textSecondary }],
            ]}
            accessibilityRole="button"
            accessibilityLabel={isStarting ? 'Starting route' : 'Start route'}
            accessibilityState={{ disabled: isStarting || isCancelling || isExpired }}
          >
            <Play size={iconSize.card} color={colors.onPrimary} />
            <Text style={[typography.subtitle, { color: colors.onPrimary }]}>{isStarting ? 'Starting...' : 'Start Route'}</Text>
          </Pressable>
        )}

        <Pressable
          onPress={() => setShowCancelSheet(true)}
          disabled={isStarting || isCancelling}
          style={[
            styles.dropBtn,
            {
              backgroundColor: colors.errorLight,
              borderRadius: radius.lg,
              height: buttonHeight.standard - 2,
              gap: spacing.sm,
            },
          ]}
          accessibilityRole="button"
          accessibilityLabel={isCancelling ? 'Dropping route' : 'Drop route'}
          accessibilityState={{ disabled: isStarting || isCancelling }}
        >
          <Trash2 size={iconSize.inline} color={colors.error} />
          <Text style={[typography.bodyBold, { color: colors.error }]}>{isCancelling ? 'Dropping...' : 'Drop Route'}</Text>
        </Pressable>
      </View>

      <ConfirmationSheet
        visible={showCancelSheet}
        title="Drop Route?"
        description="This job will be released back to the pool. This action cannot be undone."
        consequence={`You'll lose the $${(detail.payAmount / 100).toFixed(2)} payout for this job`}
        confirmLabel="Drop Route"
        confirmVariant="destructive"
        onConfirm={() => { setShowCancelSheet(false); cancelJob(); }}
        onCancel={() => setShowCancelSheet(false)}
      />
    </SafeAreaView>
  );
}

function StatItem({ icon, value, label }: { icon: React.ReactNode; value: string; label: string }) {
  const { colors, spacing, radius, typography } = useTheme();
  return (
    <View style={styles.statItem} accessibilityLabel={`${label}: ${value}`}>
      <View
        style={[
          styles.statIcon,
          { backgroundColor: colors.primaryLight, borderRadius: radius.sm, marginBottom: spacing.sm },
        ]}
      >
        {icon}
      </View>
      <Text style={[typography.cardTitle, { color: colors.text }]}>{value}</Text>
      <Text style={[typography.caption, { color: colors.textMuted, marginTop: 2 }]}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  loadingContainer: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  navbar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  backBtn: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  body: {},
  payCard: {},
  payAmount: { fontSize: 48, fontWeight: '800', letterSpacing: -1.5 },
  statsCard: {
    flexDirection: 'row',
  },
  statItem: { flex: 1, alignItems: 'center', paddingVertical: 18 },
  statDivider: { width: 1, marginVertical: 14 },
  statIcon: { width: 32, height: 32, alignItems: 'center', justifyContent: 'center' },
  sectionCard: {},
  iconRow: { flexDirection: 'row', alignItems: 'flex-start' },
  iconBox: { alignItems: 'center', justifyContent: 'center' },
  stopsCard: {},
  stopRow: { flexDirection: 'row', alignItems: 'center' },
  stopRowBorder: { borderBottomWidth: 1 },
  stopNum: { width: 26, height: 26, alignItems: 'center', justifyContent: 'center' },
  footer: { borderTopWidth: 1 },
  expiredBanner: { flexDirection: 'row', alignItems: 'flex-start' },
  startBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
  },
  continueBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
  },
  startBtnDisabled: { shadowOpacity: 0 },
  dropBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center' },
});
