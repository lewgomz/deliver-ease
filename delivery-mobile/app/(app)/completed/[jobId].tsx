import { useState } from 'react';
import { ScrollView, View, Text, StyleSheet, Pressable, ActivityIndicator } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import {
  ChevronLeft, MapPin, Clock, Package, Navigation,
  CheckCircle, SkipForward, DollarSign, Camera,
} from 'lucide-react-native';
import { useJob } from '../../../src/hooks/useJobs';
import { useTheme } from '../../../src/theme';
import { formatCurrency, formatDuration, formatTime } from '../../../src/utils/formatters';
import { FadeInView } from '../../../src/components/animated/FadeInView';
import { PhotoSlidePanel } from '../../../src/components/PhotoSlidePanel';
import type { CompletedJobDto, StopTimingDto } from 'delivery-shared';

export default function CompletedJobDetailScreen() {
  const { colors, spacing, radius, shadow, typography, iconSize, buttonHeight } = useTheme();
  const { jobId } = useLocalSearchParams<{ jobId: string }>();
  const router = useRouter();
  const { data: job, isLoading } = useJob(jobId);
  const [photoStop, setPhotoStop] = useState<StopTimingDto | null>(null);

  if (isLoading) {
    return (
      <View style={[styles.loadingContainer, { backgroundColor: colors.background }]}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  if (!job) return null;
  const detail = job as CompletedJobDto;
  const stops = detail.stops ?? [];
  const completedStops = stops.filter((s) => s.status === 'COMPLETED');
  const skippedStops = stops.filter((s) => s.status === 'SKIPPED');
  const actualDuration = detail.actualDurationMinutes ?? 0;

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
        <Text style={[typography.subtitle, { color: colors.text }]}>Job Summary</Text>
        <View style={styles.backBtn} />
      </View>

      <ScrollView showsVerticalScrollIndicator={false}>
        <View style={[styles.body, { paddingHorizontal: spacing.xl, paddingBottom: spacing.xxxl, gap: spacing.md }]}>
          {/* Earnings hero */}
          <FadeInView delay={0}>
            <View style={[styles.earningsCard, { backgroundColor: colors.successLight, borderRadius: radius.xl, padding: spacing.xxl }]}>
              <Text style={[typography.label, { color: colors.success }]}>Earned</Text>
              <Text style={[styles.earningsAmount, { color: colors.success }]}>
                {formatCurrency(detail.payAmount)}
              </Text>
              {detail.completedAt && (
                <Text style={[typography.caption, { color: colors.success, opacity: 0.7, marginTop: spacing.xs }]}>
                  Completed {formatTime(detail.completedAt)}
                </Text>
              )}
            </View>
          </FadeInView>

          {/* Summary stats */}
          <FadeInView delay={100}>
            <View style={[styles.statsCard, { backgroundColor: colors.surface, borderRadius: radius.lg }, shadow.sm]}>
              <StatItem
                icon={<Navigation size={iconSize.inline} color={colors.primary} />}
                value={String(detail.totalStops)}
                label="Stops"
                colors={colors}
                spacing={spacing}
                radius={radius}
                typography={typography}
              />
              <View style={[styles.statDivider, { backgroundColor: colors.background }]} />
              <StatItem
                icon={<Clock size={iconSize.inline} color={colors.primary} />}
                value={formatDuration(actualDuration)}
                label="Duration"
                colors={colors}
                spacing={spacing}
                radius={radius}
                typography={typography}
              />
              <View style={[styles.statDivider, { backgroundColor: colors.background }]} />
              <StatItem
                icon={<Package size={iconSize.inline} color={colors.primary} />}
                value={String(detail.totalPackages)}
                label="Packages"
                colors={colors}
                spacing={spacing}
                radius={radius}
                typography={typography}
              />
            </View>
          </FadeInView>

          {/* Pickup location */}
          <FadeInView delay={150}>
            <View style={[styles.pickupCard, { backgroundColor: colors.surface, borderRadius: radius.lg, padding: spacing.lg }, shadow.sm]}>
              <View style={[styles.pickupRow, { gap: spacing.md }]}>
                <View style={[styles.pickupIcon, { backgroundColor: colors.primaryLight, borderRadius: radius.sm }]}>
                  <MapPin size={iconSize.inline} color={colors.primary} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[typography.label, { color: colors.textMuted, marginBottom: spacing.xs }]}>Pickup Location</Text>
                  <Text style={[typography.bodyBold, { color: colors.text }]}>{detail.pickupAddress}</Text>
                </View>
              </View>
            </View>
          </FadeInView>

          {/* Stop timeline */}
          <FadeInView delay={200}>
            <View style={[styles.timelineCard, { backgroundColor: colors.surface, borderRadius: radius.lg, padding: spacing.lg }, shadow.sm]}>
              <Text style={[typography.label, { color: colors.textMuted, marginBottom: spacing.lg }]}>STOP TIMELINE</Text>
              {stops.map((stop, i) => {
                const s = stop as StopTimingDto;
                const isCompleted = s.status === 'COMPLETED';
                const isSkipped = s.status === 'SKIPPED';

                const hasPhoto = Boolean(s.photoUrl);
                const RowWrapper = hasPhoto ? Pressable : View;
                const rowProps = hasPhoto
                  ? { onPress: () => setPhotoStop(s), accessibilityHint: 'Tap to view delivery photo' }
                  : {};

                return (
                  <RowWrapper
                    key={s.id}
                    {...rowProps}
                    style={[
                      styles.stopRow,
                      { paddingVertical: spacing.md, gap: spacing.md },
                      i < stops.length - 1 && { borderBottomWidth: 1, borderBottomColor: colors.background },
                    ]}
                    accessibilityLabel={`Stop ${i + 1}: ${s.recipientName}, ${isCompleted ? 'completed' : 'skipped'}${s.durationMinutes != null ? `, ${s.durationMinutes} minutes` : ''}${hasPhoto ? ', photo available' : ''}`}
                  >
                    {/* Status indicator */}
                    <View style={[
                      styles.stopIndicator,
                      {
                        backgroundColor: isCompleted ? colors.success : colors.skippedBg,
                        borderRadius: 13,
                        width: 26,
                        height: 26,
                      },
                    ]}>
                      {isCompleted ? (
                        <CheckCircle size={iconSize.inline - 2} color={colors.onSuccess} />
                      ) : (
                        <SkipForward size={iconSize.inline - 4} color={colors.skippedText} />
                      )}
                    </View>

                    {/* Stop info */}
                    <View style={{ flex: 1 }}>
                      <View style={[styles.stopNameRow, { marginBottom: spacing.xs }]}>
                        <Text style={[typography.bodyBold, { color: colors.text, flex: 1 }]}>{s.recipientName}</Text>
                        {hasPhoto && (
                          <Camera size={iconSize.inline} color={colors.primary} style={{ marginRight: spacing.sm }} />
                        )}
                        {s.durationMinutes != null && (
                          <View style={[
                            styles.durationBadge,
                            {
                              backgroundColor: isCompleted ? colors.successLight : colors.skippedBg,
                              borderRadius: radius.sm,
                              paddingHorizontal: spacing.sm,
                              paddingVertical: 2,
                            },
                          ]}>
                            <Text style={[typography.caption, { color: isCompleted ? colors.success : colors.skippedText, fontWeight: '700' }]}>
                              {s.durationMinutes}m
                            </Text>
                          </View>
                        )}
                      </View>
                      <Text style={[typography.caption, { color: colors.textMuted }]} numberOfLines={1}>{s.address}</Text>
                      {isSkipped && s.skipReason && (
                        <Text style={[typography.caption, { color: colors.skippedText, marginTop: spacing.xs }]}>
                          Skipped: {s.skipReason.replace(/_/g, ' ').toLowerCase()}
                          {s.skipNote ? ` — ${s.skipNote}` : ''}
                        </Text>
                      )}
                      <View style={[styles.stopMeta, { gap: spacing.sm, marginTop: spacing.xs }]}>
                        <Package size={iconSize.inline - 4} color={colors.textMuted} />
                        <Text style={[typography.caption, { color: colors.textMuted }]}>
                          {s.totalPackages ?? 0} package{(s.totalPackages ?? 0) !== 1 ? 's' : ''}
                        </Text>
                        {s.arrivedAt && (
                          <>
                            <Clock size={iconSize.inline - 4} color={colors.textMuted} />
                            <Text style={[typography.caption, { color: colors.textMuted }]}>
                              Arrived {formatTime(s.arrivedAt)}
                            </Text>
                          </>
                        )}
                      </View>
                    </View>
                  </RowWrapper>
                );
              })}
            </View>
          </FadeInView>
        </View>
      </ScrollView>

      <PhotoSlidePanel
        visible={!!photoStop}
        stop={photoStop}
        onClose={() => setPhotoStop(null)}
      />
    </SafeAreaView>
  );
}

function StatItem({ icon, value, label, colors, spacing, radius, typography }: {
  icon: React.ReactNode;
  value: string;
  label: string;
  colors: ReturnType<typeof import('../../../src/theme').useTheme>['colors'];
  spacing: ReturnType<typeof import('../../../src/theme').useTheme>['spacing'];
  radius: ReturnType<typeof import('../../../src/theme').useTheme>['radius'];
  typography: ReturnType<typeof import('../../../src/theme').useTheme>['typography'];
}) {
  return (
    <View style={styles.statItem}>
      <View style={[styles.statIcon, { backgroundColor: colors.primaryLight, borderRadius: radius.sm, marginBottom: spacing.sm }]}>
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
  navbar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  backBtn: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  body: {},
  earningsCard: {},
  earningsAmount: { fontSize: 42, fontWeight: '800', letterSpacing: -1 },
  statsCard: { flexDirection: 'row' },
  statItem: { flex: 1, alignItems: 'center', paddingVertical: 18 },
  statDivider: { width: 1, marginVertical: 14 },
  statIcon: { width: 32, height: 32, alignItems: 'center', justifyContent: 'center' },
  pickupCard: {},
  pickupRow: { flexDirection: 'row', alignItems: 'flex-start' },
  pickupIcon: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center' },
  timelineCard: {},
  stopRow: { flexDirection: 'row', alignItems: 'flex-start' },
  stopIndicator: { alignItems: 'center', justifyContent: 'center', marginTop: 2 },
  stopNameRow: { flexDirection: 'row', alignItems: 'center' },
  durationBadge: {},
  stopMeta: { flexDirection: 'row', alignItems: 'center' },
});
