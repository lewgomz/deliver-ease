import { useCallback } from 'react';
import { ScrollView, View, Text as RNText, StyleSheet } from 'react-native';
import { useRouter } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import {
  TrendingUp, Package, Briefcase, ChevronRight, CheckCircle,
  Clock, MapPin, Compass, Truck, Zap, Search,
} from 'lucide-react-native';
import { authApi } from '../../src/api/auth.api';
import { useAuthStore } from '../../src/stores/authStore';
import { useNewJobsStore } from '../../src/stores/newJobsStore';
import { useMyJobs, useJobs } from '../../src/hooks/useJobs';
import { useActiveJobStore } from '../../src/stores/activeJobStore';
import { formatCurrency, formatTimeRange } from '../../src/utils/formatters';
import { FadeInView } from '../../src/components/animated/FadeInView';
import { AnimatedPressable } from '../../src/components/animated/AnimatedPressable';
import { useTheme } from '../../src/theme';
import type { AppColors } from '../../src/theme';
import type {
  spacing as SpacingType,
  radius as RadiusType,
  shadow as ShadowType,
  typography as TypographyType,
  iconSize as IconSizeType,
  touchTarget as TouchTargetType,
} from '../../src/theme/tokens';
import type { JobDto } from 'delivery-shared';

type ThemeTokens = {
  colors: AppColors;
  spacing: typeof SpacingType;
  radius: typeof RadiusType;
  shadow: typeof ShadowType;
  typography: typeof TypographyType;
  iconSize: typeof IconSizeType;
  touchTarget: typeof TouchTargetType;
};

export default function DashboardScreen() {
  const router = useRouter();
  const user = useAuthStore((s) => s.user);
  const { data: stats } = useQuery({ queryKey: ['stats'], queryFn: authApi.getStats });
  const { data: myJobs = [] } = useMyJobs();
  const { jobs: availableJobs } = useJobs();
  const { jobId: activeJobId } = useActiveJobStore();
  const newJobsBadge = useNewJobsStore((s) => s.badgeCount);
  const resetBadge = useNewJobsStore((s) => s.resetBadge);

  const handleFindJobs = useCallback(() => {
    resetBadge();
    router.push('/(app)/jobs');
  }, [resetBadge, router]);

  const { colors, spacing, radius, shadow, typography, iconSize, touchTarget } = useTheme();
  const styles = makeStyles({ colors, spacing, radius, shadow, typography, iconSize, touchTarget });
  const statsData = stats as { completedToday?: number; completedTotal?: number; earningsToday?: number } | undefined;
  const jobList = (Array.isArray(myJobs) ? myJobs : []) as JobDto[];
  const hasActiveJob = activeJobId || jobList.some((j) => j.status === 'IN_PROGRESS');

  return (
    <View style={styles.safe}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
        <View style={styles.body}>
          {/* Active job banner */}
          {hasActiveJob && (
            <FadeInView>
              <AnimatedPressable
                style={styles.activeBanner}
                accessibilityLabel="Active delivery in progress — tap to view"
                accessibilityRole="button"
                onPress={() => {
                  if (activeJobId) {
                    router.push('/active');
                  } else {
                    const inProgressJob = jobList.find((j) => j.status === 'IN_PROGRESS');
                    if (inProgressJob) router.push(`/(app)/queue/${inProgressJob.id}`);
                  }
                }}
              >
                <View style={styles.activeDot} />
                <RNText style={styles.activeBannerText}>Active delivery in progress</RNText>
                <ChevronRight size={iconSize.inline} color={colors.surface} />
              </AnimatedPressable>
            </FadeInView>
          )}

          {/* Earnings hero card */}
          <FadeInView delay={0}>
            <AnimatedPressable
              style={styles.earningsCard}
              accessibilityLabel="View earnings"
              accessibilityRole="button"
              onPress={() => router.push('/(app)/earnings')}
            >
              <View style={styles.earningsHeader}>
                <RNText style={styles.earningsLabel}>Earnings Today</RNText>
                <TrendingUp size={iconSize.card} color={colors.success} />
              </View>
              <RNText style={styles.earningsAmount}>
                {formatCurrency(statsData?.earningsToday ?? 0)}
              </RNText>
              <View style={styles.earningsFooter}>
                <View style={styles.earningsStat}>
                  <Package size={iconSize.inline} color={colors.earningsCardMuted} />
                  <RNText style={styles.earningsStatText}>
                    {statsData?.completedToday ?? 0} today
                  </RNText>
                </View>
                <View style={styles.earningsDivider} />
                <View style={styles.earningsStat}>
                  <Zap size={iconSize.inline} color={colors.earningsCardMuted} />
                  <RNText style={styles.earningsStatText}>
                    {statsData?.completedTotal ?? 0} total
                  </RNText>
                </View>
              </View>
            </AnimatedPressable>
          </FadeInView>

          {/* Stats row */}
          <FadeInView delay={100}>
            <View style={styles.statsRow}>
              <AnimatedPressable
                style={styles.statCard}
                wrapperStyle={{ flex: 1 }}
                accessibilityLabel={`${availableJobs.length} available jobs${newJobsBadge > 0 ? `, ${newJobsBadge} new` : ''}`}
                accessibilityRole="button"
                onPress={handleFindJobs}
              >
                <View style={[styles.statIcon, { backgroundColor: colors.primaryLight }]}>
                  <Search size={iconSize.card} color={colors.primary} />
                  {newJobsBadge > 0 && (
                    <View style={styles.badge}>
                      <RNText style={styles.badgeText}>
                        {newJobsBadge > 99 ? '99+' : newJobsBadge}
                      </RNText>
                    </View>
                  )}
                </View>
                <RNText style={styles.statValue}>{availableJobs.length}</RNText>
                <RNText style={styles.statLabel}>Available{'\n'}Jobs</RNText>
              </AnimatedPressable>

              <AnimatedPressable
                style={styles.statCard}
                wrapperStyle={{ flex: 1 }}
                accessibilityLabel={`${statsData?.completedToday ?? 0} completed today`}
                accessibilityRole="button"
                onPress={() => router.push('/(app)/completed')}
              >
                <View style={[styles.statIcon, { backgroundColor: colors.successLight }]} accessibilityElementsHidden>
                  <CheckCircle size={iconSize.card} color={colors.success} />
                </View>
                <RNText style={styles.statValue}>{statsData?.completedToday ?? 0}</RNText>
                <RNText style={styles.statLabel}>Completed{'\n'}Today</RNText>
              </AnimatedPressable>

              <AnimatedPressable
                style={styles.statCard}
                wrapperStyle={{ flex: 1 }}
                accessibilityLabel={`${jobList.length} jobs in queue`}
                accessibilityRole="button"
                onPress={() => router.push('/(app)/queue')}
              >
                <View style={[styles.statIcon, { backgroundColor: colors.warningLight }]} accessibilityElementsHidden>
                  <Briefcase size={iconSize.card} color={colors.warning} />
                </View>
                <RNText style={styles.statValue}>{jobList.length}</RNText>
                <RNText style={styles.statLabel}>Jobs in{'\n'}Queue</RNText>
              </AnimatedPressable>
            </View>
          </FadeInView>

          {/* Upcoming routes section */}
          <FadeInView delay={200}>
            <View style={styles.sectionHeader}>
              <RNText style={styles.sectionTitle}>UPCOMING ROUTES</RNText>
              {jobList.length > 0 && (
                <AnimatedPressable
                  accessibilityLabel="See all upcoming routes"
                  accessibilityRole="button"
                  onPress={() => router.push('/(app)/queue')}
                >
                  <RNText style={styles.seeAll}>See All</RNText>
                </AnimatedPressable>
              )}
            </View>

            {jobList.length > 0 ? (
              <View style={styles.routesList}>
                {jobList.slice(0, 3).map((job) => (
                  <AnimatedPressable
                    key={job.id}
                    style={styles.routeCard}
                    accessibilityLabel={`Route to ${job.pickupAddress}, paying ${formatCurrency(job.payAmount)}`}
                    accessibilityRole="button"
                    onPress={() => router.push(`/(app)/queue/${job.id}`)}
                  >
                    <View style={styles.routeTop}>
                      <View style={[styles.routeIconWrap, { backgroundColor: colors.primaryLight }]}>
                        <Truck size={iconSize.inline} color={colors.primary} />
                      </View>
                      <RNText style={styles.routePay}>{formatCurrency(job.payAmount)}</RNText>
                    </View>
                    <RNText style={styles.routeAddress} numberOfLines={1}>
                      {job.pickupAddress}
                    </RNText>
                    <View style={styles.routeBottom}>
                      <View style={styles.routeMeta}>
                        <Clock size={iconSize.inline} color={colors.textMuted} />
                        <RNText style={styles.routeTime}>
                          {formatTimeRange(job.scheduledStart, job.scheduledEnd)}
                        </RNText>
                      </View>
                      <ChevronRight size={iconSize.inline} color={colors.textMuted} />
                    </View>
                  </AnimatedPressable>
                ))}
              </View>
            ) : (
              <AnimatedPressable
                style={styles.emptyRouteCard}
                accessibilityLabel="Ready to earn? Browse available jobs and accept your first route"
                accessibilityRole="button"
                onPress={() => router.push('/(app)/jobs')}
              >
                <View style={styles.emptyRouteIcon}>
                  <Compass size={iconSize.nav} color={colors.primary} />
                </View>
                <RNText style={styles.emptyRouteTitle}>Ready to earn?</RNText>
                <RNText style={styles.emptyRouteSubtitle}>
                  Browse available jobs and accept your first route
                </RNText>
                <View style={styles.emptyRouteCta}>
                  <RNText style={styles.emptyRouteCtaText}>Find Jobs</RNText>
                  <ChevronRight size={iconSize.inline} color={colors.primary} />
                </View>
              </AnimatedPressable>
            )}
          </FadeInView>

          {/* Quick actions */}
          <FadeInView delay={300}>
            <RNText style={styles.sectionTitle}>QUICK ACTIONS</RNText>
            <View style={styles.actionsRow}>
              <AnimatedPressable
                style={styles.actionCard}
                accessibilityLabel={`Find jobs${newJobsBadge > 0 ? `, ${newJobsBadge} new` : ''}`}
                accessibilityRole="button"
                onPress={handleFindJobs}
              >
                <View style={[styles.actionIcon, { backgroundColor: colors.primaryLight }]}>
                  <Compass size={iconSize.card} color={colors.primary} />
                  {newJobsBadge > 0 && (
                    <View style={styles.badge}>
                      <RNText style={styles.badgeText}>
                        {newJobsBadge > 99 ? '99+' : newJobsBadge}
                      </RNText>
                    </View>
                  )}
                </View>
                <RNText style={styles.actionLabel}>Find Jobs</RNText>
              </AnimatedPressable>

              <AnimatedPressable
                style={styles.actionCard}
                accessibilityLabel="My routes"
                accessibilityRole="button"
                onPress={() => router.push('/(app)/queue')}
              >
                <View style={[styles.actionIcon, { backgroundColor: colors.successLight }]}>
                  <Truck size={iconSize.card} color={colors.success} />
                </View>
                <RNText style={styles.actionLabel}>My Routes</RNText>
              </AnimatedPressable>

              {hasActiveJob ? (
                <AnimatedPressable
                  style={styles.actionCard}
                  accessibilityLabel="View active job"
                  accessibilityRole="button"
                  onPress={() => router.push('/active')}
                >
                  <View style={[styles.actionIcon, { backgroundColor: colors.warningLight }]}>
                    <MapPin size={iconSize.card} color={colors.warning} />
                  </View>
                  <RNText style={styles.actionLabel}>Active Job</RNText>
                </AnimatedPressable>
              ) : (
                <AnimatedPressable
                  style={styles.actionCard}
                  accessibilityLabel="Settings"
                  accessibilityRole="button"
                  onPress={() => router.push('/(app)/settings')}
                >
                  <View style={[styles.actionIcon, { backgroundColor: colors.surfaceSecondary }]}>
                    <Package size={iconSize.card} color={colors.textSecondary} />
                  </View>
                  <RNText style={styles.actionLabel}>Settings</RNText>
                </AnimatedPressable>
              )}
            </View>
          </FadeInView>
        </View>
      </ScrollView>
    </View>
  );
}

function makeStyles({ colors, spacing, radius, shadow, typography, touchTarget }: ThemeTokens) {
  return StyleSheet.create({
    safe: { flex: 1, backgroundColor: colors.background },
    scrollContent: { flexGrow: 1 },
    body: { paddingHorizontal: spacing.xl, paddingBottom: spacing.xxxl, paddingTop: spacing.xs },

    // Active banner
    activeBanner: {
      flexDirection: 'row', alignItems: 'center', gap: spacing.sm,
      backgroundColor: colors.success, borderRadius: radius.lg, padding: spacing.md,
      marginBottom: spacing.lg, minHeight: touchTarget.minimum,
    },
    activeDot: { width: spacing.sm, height: spacing.sm, borderRadius: spacing.xs, backgroundColor: colors.successLight },
    activeBannerText: { flex: 1, color: colors.surface, ...typography.bodyBold },

    // Earnings card
    earningsCard: {
      backgroundColor: colors.earningsCardBg, borderRadius: radius.xl,
      padding: spacing.xxl, marginBottom: spacing.lg,
    },
    earningsHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
    earningsLabel: { color: colors.earningsCardMuted, ...typography.caption, fontWeight: '500' as const },
    earningsAmount: { color: colors.earningsCardText, ...typography.heroNumber, marginTop: spacing.sm, letterSpacing: -1 },
    earningsFooter: {
      flexDirection: 'row', alignItems: 'center', marginTop: spacing.md,
      paddingTop: spacing.md, borderTopWidth: 1, borderTopColor: colors.earningsCardBorder,
    },
    earningsStat: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
    earningsStatText: { color: colors.earningsCardMuted, ...typography.caption },
    earningsDivider: {
      width: 1, height: 14, backgroundColor: colors.earningsCardBorder, marginHorizontal: spacing.lg,
    },

    // Stats row
    statsRow: { flexDirection: 'row', gap: spacing.sm, marginBottom: spacing.xxl },
    statCard: {
      flex: 1, backgroundColor: colors.surface, borderRadius: radius.lg, padding: spacing.md,
      minHeight: touchTarget.minimum, alignItems: 'center' as const,
      ...shadow.sm,
    },
    statIcon: {
      width: 36, height: 36, borderRadius: radius.md,
      alignItems: 'center' as const, justifyContent: 'center' as const, marginBottom: spacing.md,
    },
    statValue: { fontSize: 26, fontWeight: '800' as const, color: colors.text, letterSpacing: -0.5 },
    statLabel: { ...typography.caption, color: colors.textSecondary, marginTop: 2 },

    // Section headers
    sectionHeader: {
      flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: spacing.md,
    },
    sectionTitle: { ...typography.label, color: colors.textMuted, marginBottom: spacing.md },
    seeAll: { ...typography.bodyBold, color: colors.primary, marginBottom: spacing.md },

    // Route cards
    routesList: { gap: spacing.md, marginBottom: spacing.xxl },
    routeCard: {
      backgroundColor: colors.surface, borderRadius: radius.lg, padding: spacing.lg, gap: spacing.sm,
      ...shadow.sm,
    },
    routeTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
    routeIconWrap: {
      width: 36, height: 36, borderRadius: radius.md, backgroundColor: colors.primaryLight,
      alignItems: 'center' as const, justifyContent: 'center' as const,
    },
    routePay: { ...typography.title, color: colors.text, letterSpacing: -0.5 },
    routeAddress: { ...typography.bodyBold, color: colors.textSecondary },
    routeBottom: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
    routeMeta: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
    routeTime: { ...typography.caption, color: colors.textMuted },

    // Empty route card
    emptyRouteCard: {
      backgroundColor: colors.surface, borderRadius: radius.xl, padding: spacing.xxxl,
      alignItems: 'center' as const, borderWidth: 1.5, borderColor: colors.border,
      borderStyle: 'dashed' as const, marginBottom: spacing.xxl, minHeight: touchTarget.minimum,
    },
    emptyRouteIcon: {
      width: 52, height: 52, borderRadius: 26, backgroundColor: colors.primaryLight,
      alignItems: 'center' as const, justifyContent: 'center' as const, marginBottom: spacing.md,
    },
    emptyRouteTitle: { ...typography.subtitle, color: colors.text, marginBottom: spacing.xs },
    emptyRouteSubtitle: {
      ...typography.caption, color: colors.textMuted,
      textAlign: 'center' as const, marginBottom: spacing.md,
    },
    emptyRouteCta: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
    emptyRouteCtaText: { ...typography.bodyBold, color: colors.primary },

    // Quick actions
    actionsRow: { flexDirection: 'row', gap: spacing.md },
    actionCard: {
      flex: 1, backgroundColor: colors.surface, borderRadius: radius.lg, padding: spacing.lg,
      alignItems: 'center' as const, minHeight: touchTarget.minimum,
      ...shadow.sm,
    },
    actionIcon: {
      width: 44, height: 44, borderRadius: radius.md,
      alignItems: 'center' as const, justifyContent: 'center' as const, marginBottom: spacing.sm,
    },
    actionLabel: { ...typography.label, color: colors.text, textAlign: 'center' as const, letterSpacing: 0 },

    // Badge
    badge: {
      position: 'absolute' as const,
      top: -4,
      right: -4,
      backgroundColor: colors.error,
      borderRadius: 10,
      minWidth: 20,
      height: 20,
      alignItems: 'center' as const,
      justifyContent: 'center' as const,
      paddingHorizontal: 4,
    },
    badgeText: {
      color: '#fff',
      fontSize: 11,
      fontWeight: '700' as const,
      textAlign: 'center' as const,
    },
  });
}
