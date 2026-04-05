import { View, Text, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { useEffect } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import * as Haptics from 'expo-haptics';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withDelay,
  withTiming,
  FadeInUp,
} from 'react-native-reanimated';
import { CheckCircle, MapPin, Package, SkipForward, Clock, DollarSign } from 'lucide-react-native';
import { useActiveJobStore } from '@/stores/activeJobStore';
import { useTheme } from '../../src/theme';
import { formatCurrency, formatDuration } from '@/utils/formatters';
import { AnimatedPressable } from '@/components/animated/AnimatedPressable';
import { showSuccessToast } from '@/utils/toast';

export default function CompleteScreen() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { colors, spacing, radius, shadow } = useTheme();
  const { stops, completedStopIds, skippedStopIds, startedAt, payAmount, reset } = useActiveJobStore();

  const checkScale = useSharedValue(0);

  useEffect(() => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    checkScale.value = withSpring(1, { damping: 8, stiffness: 150 });
    showSuccessToast('Job Complete!', 'Great work on your delivery');
  }, [checkScale]);

  const checkAnimatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: checkScale.value }],
  }));

  const totalPackages = stops.reduce((sum, s) => sum + (s.totalPackages ?? 0), 0);
  const completedCount = completedStopIds.length;
  const skippedCount = skippedStopIds.length;

  async function handleDone() {
    reset();
    await queryClient.refetchQueries({ queryKey: ['jobs', 'mine'] });
    queryClient.invalidateQueries({ queryKey: ['stats'] });
    router.replace('/(app)/queue');
  }

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.background }]} edges={['top', 'bottom']}>
      <View style={styles.body}>
        {/* Hero */}
        <View style={styles.heroSection}>
          <Animated.View style={[styles.checkCircle, { backgroundColor: colors.successLight }, checkAnimatedStyle]}>
            <CheckCircle size={60} color={colors.successAccent} />
          </Animated.View>
          <Animated.Text
            entering={FadeInUp.delay(200).duration(400).springify()}
            style={[styles.heroTitle, { color: colors.text }]}
          >
            Job Complete!
          </Animated.Text>
          <Animated.Text
            entering={FadeInUp.delay(300).duration(400).springify()}
            style={[styles.heroSubtitle, { color: colors.textSecondary }]}
          >
            Great work — your delivery has been recorded.
          </Animated.Text>
        </View>

        {/* Summary card */}
        <Animated.View
          entering={FadeInUp.delay(400).duration(500).springify().damping(18)}
          style={[styles.summaryCard, { backgroundColor: colors.surface }, shadow.sm]}
        >
          <Text style={[styles.summaryHeader, { color: colors.textSecondary }]}>Delivery Summary</Text>

          <View style={styles.summaryRow}>
            <View style={[styles.summaryIconWrap, { backgroundColor: colors.primaryLight }]}>
              <MapPin size={16} color={colors.primary} />
            </View>
            <Text style={[styles.summaryLabel, { color: colors.textSecondary }]}>Stops Completed</Text>
            <Text style={[styles.summaryValue, { color: colors.successAccent }]}>{completedCount} / {stops.length}</Text>
          </View>

          <View style={[styles.rowDivider, { backgroundColor: colors.background }]} />

          <View style={styles.summaryRow}>
            <View style={[styles.summaryIconWrap, { backgroundColor: colors.primaryLight }]}>
              <Package size={16} color={colors.primary} />
            </View>
            <Text style={[styles.summaryLabel, { color: colors.textSecondary }]}>Packages Delivered</Text>
            <Text style={[styles.summaryValue, { color: colors.successAccent }]}>{totalPackages}</Text>
          </View>

          {startedAt && (
            <>
              <View style={[styles.rowDivider, { backgroundColor: colors.background }]} />
              <View style={styles.summaryRow}>
                <View style={[styles.summaryIconWrap, { backgroundColor: colors.purpleLight }]}>
                  <Clock size={16} color={colors.purpleAccent} />
                </View>
                <Text style={[styles.summaryLabel, { color: colors.textSecondary }]}>Total Time</Text>
                <Text style={[styles.summaryValue, { color: colors.successAccent }]}>
                  {formatDuration(Math.floor((Date.now() - new Date(startedAt).getTime()) / 60000))}
                </Text>
              </View>
            </>
          )}

          {payAmount != null && (
            <>
              <View style={[styles.rowDivider, { backgroundColor: colors.background }]} />
              <View style={styles.summaryRow}>
                <View style={[styles.summaryIconWrap, { backgroundColor: colors.successLight }]}>
                  <DollarSign size={16} color={colors.success} />
                </View>
                <Text style={[styles.summaryLabel, { color: colors.textSecondary }]}>Earnings</Text>
                <Text style={[styles.summaryValue, { color: colors.successAccent }]}>{formatCurrency(payAmount)}</Text>
              </View>
            </>
          )}

          {skippedCount > 0 && (
            <>
              <View style={[styles.rowDivider, { backgroundColor: colors.background }]} />
              <View style={styles.summaryRow}>
                <View style={[styles.summaryIconWrap, { backgroundColor: colors.warningLight }]}>
                  <SkipForward size={16} color={colors.warning} />
                </View>
                <Text style={[styles.summaryLabel, { color: colors.textSecondary }]}>Stops Skipped</Text>
                <Text style={[styles.summaryValue, { color: colors.warning }]}>{skippedCount}</Text>
              </View>
            </>
          )}
        </Animated.View>
      </View>

      {/* Done button keeps blue/white */}
      <Animated.View
        entering={FadeInUp.delay(600).duration(400).springify()}
        style={styles.footer}
      >
        <AnimatedPressable onPress={handleDone} style={[styles.doneBtn, { backgroundColor: colors.primary, shadowColor: colors.primary }]} haptic>
          <Text style={[styles.doneBtnText, { color: colors.onPrimary }]}>Back to Dashboard</Text>
        </AnimatedPressable>
      </Animated.View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  body: { flex: 1, justifyContent: 'center', paddingHorizontal: 24, gap: 24 },
  heroSection: { alignItems: 'center', gap: 12 },
  checkCircle: {
    width: 104, height: 104, borderRadius: 52,
    alignItems: 'center', justifyContent: 'center',
  },
  heroTitle: { fontSize: 32, fontWeight: '800', letterSpacing: -0.5, textAlign: 'center' },
  heroSubtitle: { fontSize: 15, textAlign: 'center', lineHeight: 22 },
  summaryCard: {
    borderRadius: 22, padding: 22,
    gap: 0,
  },
  summaryHeader: { fontSize: 13, fontWeight: '700', letterSpacing: 0.8, marginBottom: 18 },
  summaryRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  summaryIconWrap: {
    width: 34, height: 34, borderRadius: 9,
    alignItems: 'center', justifyContent: 'center',
  },
  warningIcon: {},
  summaryLabel: { flex: 1, fontSize: 15, fontWeight: '500' },
  summaryValue: { fontSize: 17, fontWeight: '800' },
  warningValue: {},
  rowDivider: { height: 1, marginVertical: 14 },
  footer: {
    paddingHorizontal: 24, paddingTop: 12, paddingBottom: 34,
  },
  doneBtn: {
    borderRadius: 16, height: 58,
    alignItems: 'center', justifyContent: 'center',
    shadowOpacity: 0.35, shadowRadius: 12, shadowOffset: { width: 0, height: 4 },
  },
  doneBtnText: { fontSize: 17, fontWeight: '700' },
});
