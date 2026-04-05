import { useState, useMemo } from 'react';
import { ScrollView, View, Text, StyleSheet, Pressable, ActivityIndicator, Dimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import {
  ChevronLeft, ChevronDown, ChevronUp, DollarSign, TrendingUp, Clock, Target,
  Package, MapPin, Truck, BarChart3,
} from 'lucide-react-native';
import { VictoryPie, VictoryBar, VictoryChart, VictoryAxis, VictoryLine, VictoryStack, VictoryTooltip, VictoryLabel } from 'victory-native';
import { authApi } from '../../src/api/auth.api';
import { useTheme } from '../../src/theme';
import { formatCurrency } from '../../src/utils/formatters';
import { FadeInView } from '../../src/components/animated/FadeInView';
import { AnimatedPressable } from '../../src/components/animated/AnimatedPressable';
import { ErrorBoundary } from '../../src/components/ErrorBoundary';
import { ChartErrorFallback } from '../../src/components/ChartErrorFallback';
import { EmptyState } from '../../src/components/EmptyState';
import type { AnalyticsResponseDto } from 'delivery-shared';

type RangeKey = '1W' | '2W' | '1M' | '3M' | 'ALL';

const RANGE_OPTIONS: { key: RangeKey; label: string; days: number | null }[] = [
  { key: '1W', label: '1W', days: 7 },
  { key: '2W', label: '2W', days: 14 },
  { key: '1M', label: '1M', days: 30 },
  { key: '3M', label: '3M', days: 90 },
  { key: 'ALL', label: 'All', days: 365 },
];

const SCREEN_WIDTH = Dimensions.get('window').width;
const CHART_WIDTH = SCREEN_WIDTH - 40;

// pieColors moved into component to use theme tokens

export default function EarningsScreen() {
  const { colors, spacing, radius, shadow, typography, iconSize, touchTarget } = useTheme();
  const router = useRouter();
  const pieColors = [colors.successAccent, colors.error, colors.warningAccent];
  const [range, setRange] = useState<RangeKey>('1W');
  const [chartsExpanded, setChartsExpanded] = useState(false);

  const { from, to } = useMemo(() => {
    const now = new Date();
    const opt = RANGE_OPTIONS.find((r) => r.key === range)!;
    const fromDate = new Date(now.getTime() - (opt.days ?? 365) * 86400000);
    // Add 1 day to 'to' to ensure we cover the full current day across timezones
    const toDate = new Date(now.getTime() + 86400000);
    return {
      from: fromDate.toISOString().slice(0, 10),
      to: toDate.toISOString().slice(0, 10),
    };
  }, [range]);

  const { data, isLoading } = useQuery({
    queryKey: ['analytics', from, to],
    queryFn: () => authApi.getAnalytics(from, to),
    staleTime: 0,
  });

  const analytics = data as AnalyticsResponseDto | undefined;

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.background }]} edges={['top']}>
      {/* Navbar */}
      <View style={styles.navbar}>
        <AnimatedPressable onPress={() => router.back()} style={styles.backBtn} hitSlop={8} accessibilityRole="button" accessibilityLabel="Go back to dashboard">
          <ChevronLeft size={22} color={colors.text} />
        </AnimatedPressable>
        <Text style={[styles.navTitle, { color: colors.text }]}>Earnings & Analytics</Text>
        <View style={styles.backBtn} />
      </View>

      {/* Date range pills */}
      <View style={styles.rangeRow}>
        {RANGE_OPTIONS.map((opt) => (
          <Pressable
            key={opt.key}
            onPress={() => setRange(opt.key)}
            style={[styles.rangePill, { backgroundColor: colors.surface, borderColor: colors.border }, range === opt.key && { backgroundColor: colors.primary, borderColor: colors.primary }]}
            accessibilityRole="button"
            accessibilityLabel={`Show ${opt.label} range`}
            accessibilityState={{ selected: range === opt.key }}
          >
            <Text style={[styles.rangePillText, { color: colors.textSecondary }, range === opt.key && { color: colors.surface }]}>
              {opt.label}
            </Text>
          </Pressable>
        ))}
      </View>

      {isLoading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={colors.primary} />
        </View>
      ) : !analytics || analytics.summary.totalJobs === 0 ? (
        <EmptyState
          icon={BarChart3}
          title="No data yet"
          subtitle="Complete some deliveries to see your analytics"
          ctaLabel="Find Jobs"
          ctaOnPress={() => router.push('/(app)/jobs')}
        />
      ) : (
        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
          {/* KPI Cards */}
          <FadeInView delay={0}>
            <View style={styles.kpiGrid}>
              <KpiCard
                icon={<DollarSign size={18} color={colors.success} />}
                iconBg={colors.successLight}
                label="Total Earnings"
                value={formatCurrency(analytics.summary.totalEarnings)}
                large
              />
              <KpiCard
                icon={<Target size={18} color={colors.primary} />}
                iconBg={colors.primaryLight}
                label="Completion Rate"
                value={`${Math.round(analytics.summary.completionRate * 100)}%`}
              />
              <KpiCard
                icon={<TrendingUp size={18} color={colors.warning} />}
                iconBg={colors.warningLight}
                label="Avg per Job"
                value={formatCurrency(analytics.summary.avgEarningsPerJob)}
              />
              <KpiCard
                icon={<Clock size={18} color={colors.purpleAccent} />}
                iconBg={colors.purpleLight}
                label="Avg Duration"
                value={`${analytics.summary.avgDurationMinutes}m`}
              />
            </View>
          </FadeInView>

          {/* Charts toggle */}
          <Pressable
            onPress={() => setChartsExpanded((prev) => !prev)}
            style={[styles.chartsToggle, { backgroundColor: colors.surface, borderRadius: radius.lg, padding: spacing.lg }, shadow.sm]}
            accessibilityRole="button"
            accessibilityLabel={chartsExpanded ? 'Collapse detailed charts' : 'Expand detailed charts'}
          >
            <Text style={[typography.subtitle, { color: colors.text }]}>Explore More</Text>
            {chartsExpanded
              ? <ChevronUp size={iconSize.card} color={colors.textSecondary} />
              : <ChevronDown size={iconSize.card} color={colors.textSecondary} />}
          </Pressable>

          {/* Status Pie Chart */}
          {chartsExpanded && (<><FadeInView delay={100}>
            <ErrorBoundary level="component" fallback={<ChartErrorFallback />}>
            <View style={[styles.chartCard, { backgroundColor: colors.surface }, shadow.sm]}>
              <Text style={[styles.chartTitle, { color: colors.textSecondary }]}>Job Status Breakdown</Text>
              <View style={styles.pieContainer}>
                <VictoryPie
                  data={analytics.statusBreakdown.filter((s) => s.count > 0).map((s) => ({
                    x: s.status,
                    y: s.count,
                  }))}
                  colorScale={pieColors.slice(0, analytics.statusBreakdown.filter((s) => s.count > 0).length)}
                  width={CHART_WIDTH - 32}
                  height={220}
                  innerRadius={50}
                  labelRadius={({ innerRadius }) => ((innerRadius as number) + 40)}
                  labels={({ datum }) => `${datum.x}\n${datum.y}`}
                  style={{
                    labels: { fontSize: 11, fill: colors.textSecondary, fontWeight: '600' },
                  }}
                  padding={{ top: 20, bottom: 20, left: 40, right: 40 }}
                />
              </View>
              <View style={styles.legendRow}>
                <LegendDot color={colors.successAccent} label={`Completed (${analytics.summary.completedJobs})`} />
                <LegendDot color={colors.error} label={`Dropped (${analytics.summary.droppedJobs})`} />
                <LegendDot color={colors.warningAccent} label={`Expired (${analytics.summary.expiredJobs})`} />
              </View>
            </View>
            </ErrorBoundary>
          </FadeInView>

          {/* Earnings Timeline */}
          {analytics.timeline.length > 1 && (
            <FadeInView delay={200}>
              <ErrorBoundary level="component" fallback={<ChartErrorFallback />}>
              <View style={[styles.chartCard, { backgroundColor: colors.surface }, shadow.sm]}>
                <Text style={[styles.chartTitle, { color: colors.textSecondary }]}>Earnings Over Time</Text>
                <VictoryChart
                  width={CHART_WIDTH - 32}
                  height={200}
                  padding={{ top: 20, bottom: 40, left: 50, right: 20 }}
                >
                  <VictoryAxis
                    tickFormat={(t: string) => t.slice(5)}
                    style={{
                      tickLabels: { fontSize: 9, fill: colors.textMuted, angle: -45 },
                      axis: { stroke: colors.border },
                    }}
                    tickCount={Math.min(analytics.timeline.length, 7)}
                  />
                  <VictoryAxis
                    dependentAxis
                    tickFormat={(t: number) => `$${(t / 100).toFixed(0)}`}
                    style={{
                      tickLabels: { fontSize: 10, fill: colors.textMuted },
                      axis: { stroke: colors.border },
                      grid: { stroke: colors.background },
                    }}
                  />
                  <VictoryLine
                    data={analytics.timeline}
                    x="date"
                    y="earnings"
                    style={{
                      data: { stroke: colors.primary, strokeWidth: 2.5 },
                    }}
                    interpolation="monotoneX"
                  />
                </VictoryChart>
              </View>
              </ErrorBoundary>
            </FadeInView>
          )}

          {/* Job Activity Timeline */}
          {analytics.timeline.length > 1 && (
            <FadeInView delay={300}>
              <ErrorBoundary level="component" fallback={<ChartErrorFallback />}>
              <View style={[styles.chartCard, { backgroundColor: colors.surface }, shadow.sm]}>
                <Text style={[styles.chartTitle, { color: colors.textSecondary }]}>Daily Job Activity</Text>
                <VictoryChart
                  width={CHART_WIDTH - 32}
                  height={200}
                  padding={{ top: 20, bottom: 40, left: 40, right: 20 }}
                >
                  <VictoryAxis
                    tickFormat={(t: string) => t.slice(5)}
                    style={{
                      tickLabels: { fontSize: 9, fill: colors.textMuted, angle: -45 },
                      axis: { stroke: colors.border },
                    }}
                    tickCount={Math.min(analytics.timeline.length, 7)}
                  />
                  <VictoryAxis
                    dependentAxis
                    style={{
                      tickLabels: { fontSize: 10, fill: colors.textMuted },
                      axis: { stroke: colors.border },
                      grid: { stroke: colors.background },
                    }}
                  />
                  <VictoryStack colorScale={pieColors}>
                    <VictoryBar data={analytics.timeline} x="date" y="completed" />
                    <VictoryBar data={analytics.timeline} x="date" y="dropped" />
                    <VictoryBar data={analytics.timeline} x="date" y="expired" />
                  </VictoryStack>
                </VictoryChart>
              </View>
              </ErrorBoundary>
            </FadeInView>
          )}

          {/* Detailed KPIs */}
          <FadeInView delay={400}>
            <View style={[styles.detailCard, { backgroundColor: colors.surface }, shadow.sm]}>
              <Text style={[styles.chartTitle, { color: colors.textSecondary }]}>Detailed Metrics</Text>
              <DetailRow icon={<Truck size={15} color={colors.primary} />} label="Total Jobs" value={String(analytics.summary.totalJobs)} />
              <DetailRow icon={<Package size={15} color={colors.success} />} label="Completed" value={String(analytics.summary.completedJobs)} valueColor={colors.success} />
              <DetailRow icon={<Package size={15} color={colors.error} />} label="Dropped" value={String(analytics.summary.droppedJobs)} valueColor={colors.error} />
              <DetailRow icon={<Package size={15} color={colors.warningAccent} />} label="Expired" value={String(analytics.summary.expiredJobs)} valueColor={colors.warningAccent} />
              <DetailRow icon={<DollarSign size={15} color={colors.error} />} label="Lost Earnings" value={formatCurrency(analytics.summary.droppedEarnings)} valueColor={colors.error} />
              <DetailRow icon={<MapPin size={15} color={colors.primary} />} label="Total Stops" value={String(analytics.summary.totalStops)} />
              <DetailRow icon={<Package size={15} color={colors.primary} />} label="Total Packages" value={String(analytics.summary.totalPackages)} />
            </View>
          </FadeInView>
          </>)}
        </ScrollView>
      )}
    </SafeAreaView>
  );
}

function KpiCard({ icon, iconBg, label, value, large }: {
  icon: React.ReactNode; iconBg: string; label: string; value: string; large?: boolean;
}) {
  const { colors, radius, spacing, shadow, typography } = useTheme();
  return (
    <View style={[styles.kpiCard, { backgroundColor: colors.surface, borderRadius: radius.lg, padding: spacing.lg }, shadow.sm, large && styles.kpiCardLarge]}>
      <View style={[styles.kpiIcon, { backgroundColor: iconBg, borderRadius: radius.sm }]}>{icon}</View>
      <Text style={[{ fontSize: large ? 26 : 22, fontWeight: '800', letterSpacing: -0.5 }, { color: colors.text }]}>{value}</Text>
      <Text style={[typography.caption, { color: colors.textMuted, marginTop: 2 }]}>{label}</Text>
    </View>
  );
}

function LegendDot({ color, label }: { color: string; label: string }) {
  const { colors, typography } = useTheme();
  return (
    <View style={styles.legendItem}>
      <View style={[styles.legendDot, { backgroundColor: color }]} />
      <Text style={[typography.caption, { color: colors.textSecondary }]}>{label}</Text>
    </View>
  );
}

function DetailRow({ icon, label, value, valueColor }: {
  icon: React.ReactNode; label: string; value: string; valueColor?: string;
}) {
  const { colors, typography } = useTheme();
  return (
    <View style={styles.detailRow}>
      <View style={styles.detailLeft}>
        {icon}
        <Text style={[typography.body, { color: colors.textSecondary }]}>{label}</Text>
      </View>
      <Text style={[typography.subtitle, { color: colors.text }, valueColor ? { color: valueColor } : undefined]}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  navbar: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: 16, paddingVertical: 12,
  },
  backBtn: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  navTitle: { fontSize: 17, fontWeight: '700' },

  // Range pills
  rangeRow: {
    flexDirection: 'row', paddingHorizontal: 20, gap: 8, marginBottom: 16,
  },
  rangePill: {
    flex: 1, alignItems: 'center', paddingVertical: 8, borderRadius: 20,
    borderWidth: 1,
  },
  rangePillActive: {},
  rangePillText: { fontSize: 13, fontWeight: '600' },
  rangePillTextActive: {},

  // Loading / Empty
  center: { flex: 1, justifyContent: 'center', alignItems: 'center', gap: 12 },
  emptyTitle: { fontSize: 18, fontWeight: '700' },
  emptySubtitle: { fontSize: 14, textAlign: 'center' },

  scrollContent: { paddingHorizontal: 20, paddingBottom: 32, gap: 16 },

  // KPI Grid
  kpiGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  kpiCard: {
    width: (CHART_WIDTH - 10) / 2,
  },
  kpiCardLarge: {},
  kpiIcon: {
    width: 34, height: 34,
    alignItems: 'center', justifyContent: 'center', marginBottom: 10,
  },
  kpiValue: { fontSize: 22, fontWeight: '800', letterSpacing: -0.5 },
  kpiValueLarge: { fontSize: 26 },
  kpiLabel: { fontSize: 12, marginTop: 2 },

  // Chart cards
  chartCard: {
    borderRadius: 18, padding: 16,
  },
  chartTitle: {
    fontSize: 13, fontWeight: '700', letterSpacing: 0.8, marginBottom: 8,
  },
  pieContainer: { alignItems: 'center' },
  legendRow: { flexDirection: 'row', justifyContent: 'center', gap: 16, marginTop: 4 },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  legendDot: { width: 8, height: 8, borderRadius: 4 },
  legendText: { fontSize: 11 },

  // Detail card
  detailCard: {
    borderRadius: 18, padding: 18, gap: 14,
  },
  detailRow: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
  },
  detailLeft: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  detailLabel: { fontSize: 14 },
  detailValue: { fontSize: 16, fontWeight: '700' },
  chartsToggle: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
  },
});
