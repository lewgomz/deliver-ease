import { ScrollView, View, Text, StyleSheet, Pressable, ActivityIndicator } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { ChevronLeft, MapPin, Clock, Navigation, Package, DollarSign, AlertTriangle } from 'lucide-react-native';
import { useJob } from '../../../src/hooks/useJobs';
import { useQueueStore } from '../../../src/stores/queueStore';
import { useTheme } from '../../../src/theme';
import { jobsApi } from '../../../src/api/jobs.api';
import { formatCurrency, formatTimeRange, formatDuration } from '../../../src/utils/formatters';
import { getErrorMessage } from '../../../src/utils/errorHandler';
import { showSuccessToast, showErrorToast } from '../../../src/utils/toast';
import { useNotificationStore } from '../../../src/stores/notificationStore';
import { AnimatedPressable } from '../../../src/components/animated/AnimatedPressable';
import { FadeInView } from '../../../src/components/animated/FadeInView';
import type { JobDto } from 'delivery-shared';

export default function JobDetailScreen() {
  const { colors, spacing, radius, shadow, typography, iconSize, buttonHeight, touchTarget } = useTheme();
  const { jobId } = useLocalSearchParams<{ jobId: string }>();
  const router = useRouter();
  const queryClient = useQueryClient();
  const wouldOverlap = useQueueStore((s) => s.wouldOverlap);
  const addJob = useQueueStore((s) => s.addJob);
  const { data: job, isLoading } = useJob(jobId);
  const overlap = job ? wouldOverlap(job as JobDto) : false;

  const { mutate: accept, isPending } = useMutation({
    mutationFn: () => jobsApi.accept(jobId),
    onSuccess: async (accepted) => {
      addJob(accepted as JobDto);
      queryClient.removeQueries({ queryKey: ['jobs', jobId] });
      queryClient.invalidateQueries({ queryKey: ['jobs', 'available'] });
      queryClient.invalidateQueries({ queryKey: ['analytics'] });
      await queryClient.refetchQueries({ queryKey: ['jobs', 'mine'] });
      showSuccessToast('Job Accepted', 'Added to your routes');
      useNotificationStore.getState().addNotification({
        type: 'job_action',
        title: 'Job accepted',
        message: `$${((accepted as JobDto).payAmount / 100).toFixed(2)} job added to your routes`,
        route: `/(app)/queue/${jobId}`,
      });
      router.back();
    },
    onError: (err) => {
      showErrorToast('Failed to Accept', getErrorMessage(err));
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
  const j = job as JobDto;

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.background }]} edges={['top']}>
      {/* Nav bar */}
      <View style={[styles.navbar, { backgroundColor: colors.background }]}>
        <Pressable onPress={() => router.back()} style={styles.backBtn} hitSlop={8} accessibilityLabel="Go back" accessibilityRole="button">
          <ChevronLeft size={iconSize.nav} color={colors.text} />
        </Pressable>
        <Text style={[styles.navTitle, { color: colors.text }]}>Job Details</Text>
        <View style={styles.backBtn} />
      </View>

      <ScrollView showsVerticalScrollIndicator={false}>
        <View style={styles.body}>
          {/* Warnings */}
          {overlap && (
            <View style={[styles.warningBanner, { backgroundColor: colors.warningBannerBg }]}>
              <AlertTriangle size={16} color={colors.warningBannerText} />
              <Text style={[styles.warningText, { color: colors.warningBannerText }]}>
                This job overlaps with one of your scheduled routes.
              </Text>
            </View>
          )}

          {/* Pay hero card */}
          <View style={[styles.payCard, { backgroundColor: colors.earningsCardBg }]}>
            <Text style={[styles.payLabel, { color: colors.earningsCardMuted }]}>Earnings</Text>
            <Text style={[styles.payAmount, { color: colors.earningsCardText }]}>{formatCurrency(j.payAmount)}</Text>
            <Text style={[styles.payTime, { color: colors.earningsCardMuted }]}>{formatTimeRange(j.scheduledStart, j.scheduledEnd)}</Text>
          </View>

          {/* Details card */}
          <View style={[styles.detailCard, { backgroundColor: colors.surface }]}>
            <DetailRow
              icon={<MapPin size={16} color={colors.primary} />}
              label="Pickup Location"
              value={j.pickupAddress}
            />
            <View style={[styles.rowDivider, { backgroundColor: colors.background }]} />
            <View style={styles.statsGrid}>
              <StatBox icon={<Navigation size={15} color={colors.primary} />} value={String(j.totalStops)} label="Stops" />
              <View style={[styles.statDivider, { backgroundColor: colors.background }]} />
              <StatBox icon={<Package size={15} color={colors.primary} />} value={String(j.totalPackages)} label="Packages" />
              <View style={[styles.statDivider, { backgroundColor: colors.background }]} />
              <StatBox icon={<Clock size={15} color={colors.primary} />} value={formatDuration(j.estimatedDurationMinutes)} label="Duration" />
            </View>
          </View>
        </View>
      </ScrollView>

      {/* CTA footer */}
      <View style={[styles.footer, { backgroundColor: colors.background, borderTopColor: colors.border }]}>
        <Pressable
          onPress={() => accept()}
          disabled={isPending || overlap}
          style={[
            styles.acceptBtn,
            { backgroundColor: colors.primary, shadowColor: colors.primary, borderRadius: radius.lg, height: buttonHeight.standard },
            (isPending || overlap) && { backgroundColor: colors.textMuted, shadowOpacity: 0 },
          ]}
          accessibilityLabel={isPending ? 'Accepting job' : overlap ? 'Time conflict prevents acceptance' : 'Accept this job'}
          accessibilityRole="button"
        >
          <Text style={[typography.subtitle, { color: colors.surface }]}>
            {isPending ? 'Accepting...' : overlap ? 'Time Conflict' : 'Accept Job'}
          </Text>
        </Pressable>
      </View>
    </SafeAreaView>
  );
}

function DetailRow({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) {
  const { colors, radius, spacing, typography } = useTheme();
  return (
    <View style={[styles.detailRow, { padding: spacing.lg }]}>
      <View style={[styles.detailIcon, { backgroundColor: colors.primaryLight, borderRadius: radius.sm }]}>{icon}</View>
      <View style={{ flex: 1 }}>
        <Text style={[typography.label, { color: colors.textMuted, marginBottom: 3 }]}>{label}</Text>
        <Text style={[typography.bodyBold, { color: colors.text }]}>{value}</Text>
      </View>
    </View>
  );
}

function StatBox({ icon, value, label }: { icon: React.ReactNode; value: string; label: string }) {
  const { colors, radius, typography } = useTheme();
  return (
    <View style={styles.statBox}>
      <View style={[styles.statIcon, { backgroundColor: colors.primaryLight, borderRadius: radius.sm }]}>{icon}</View>
      <Text style={[{ fontSize: 20, fontWeight: '800', letterSpacing: -0.5 }, { color: colors.text }]}>{value}</Text>
      <Text style={[typography.caption, { color: colors.textMuted, marginTop: 2 }]}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  loadingContainer: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  navbar: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: 16, paddingVertical: 12,
  },
  backBtn: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center' },
  navTitle: { fontSize: 17, fontWeight: '700' },
  body: { paddingHorizontal: 20, paddingBottom: 16, gap: 14 },
  warningBanner: {
    flexDirection: 'row', gap: 10, alignItems: 'flex-start',
    borderRadius: 14, padding: 14,
  },
  warningText: { flex: 1, fontSize: 14, lineHeight: 20 },
  errorBanner: { borderRadius: 14, padding: 14 },
  errorText: { fontSize: 14 },
  payCard: {
    borderRadius: 20, padding: 22,
  },
  payLabel: { fontSize: 12, fontWeight: '600', letterSpacing: 0.5 },
  payAmount: { fontSize: 48, fontWeight: '800', marginTop: 4, letterSpacing: -1.5 },
  payTime: { fontSize: 13, marginTop: 6 },
  detailCard: {
    borderRadius: 18,
    shadowColor: '#000', shadowOpacity: 0.06, shadowRadius: 10,
    shadowOffset: { width: 0, height: 2 }, elevation: 2,
    overflow: 'hidden',
  },
  detailRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, padding: 18 },
  detailIcon: {
    width: 36, height: 36, borderRadius: 10,
    alignItems: 'center', justifyContent: 'center',
  },
  detailLabel: { fontSize: 11, fontWeight: '600', letterSpacing: 0.5, marginBottom: 3 },
  detailValue: { fontSize: 15, fontWeight: '600' },
  rowDivider: { height: 1, marginHorizontal: 18 },
  statsGrid: { flexDirection: 'row', paddingVertical: 4 },
  statBox: { flex: 1, alignItems: 'center', paddingVertical: 16 },
  statDivider: { width: 1, marginVertical: 12 },
  statIcon: {
    width: 32, height: 32, borderRadius: 8,
    alignItems: 'center', justifyContent: 'center', marginBottom: 8,
  },
  statValue: { fontSize: 20, fontWeight: '800', letterSpacing: -0.5 },
  statLabel: { fontSize: 11, marginTop: 2, fontWeight: '500' },
  footer: {
    paddingHorizontal: 20, paddingBottom: 24, paddingTop: 12,
    borderTopWidth: 1,
  },
  acceptBtn: {
    alignItems: 'center', justifyContent: 'center',
    shadowOpacity: 0.35, shadowRadius: 12, shadowOffset: { width: 0, height: 4 },
  },
  acceptBtnDisabled: { shadowOpacity: 0 },
  acceptBtnText: { color: '#fff', fontSize: 17, fontWeight: '700' },
});
