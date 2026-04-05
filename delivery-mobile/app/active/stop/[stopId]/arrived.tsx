import { View, Text, StyleSheet, Pressable, TextInput, ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useMutation } from '@tanstack/react-query';
import { MapPin, Package, SkipForward, AlertCircle, X, Camera, CheckCircle } from 'lucide-react-native';
import { useState } from 'react';
import { SkipReason } from 'delivery-shared';
import { useActiveJobStore } from '@/stores/activeJobStore';
import { useTheme } from '../../../../src/theme';
import { stopsApi } from '@/api/stops.api';
import { getErrorMessage } from '@/utils/errorHandler';
import { showSuccessToast, showErrorToast } from '@/utils/toast';
import { FadeInView } from '@/components/animated/FadeInView';
import { AnimatedPressable } from '@/components/animated/AnimatedPressable';

const SKIP_REASONS: { value: SkipReason; label: string }[] = [
  { value: SkipReason.CUSTOMER_UNAVAILABLE, label: 'Customer unavailable' },
  { value: SkipReason.ACCESS_ISSUE, label: 'Access issue' },
  { value: SkipReason.SAFETY_CONCERN, label: 'Safety concern' },
  { value: SkipReason.WRONG_ADDRESS, label: 'Wrong address' },
  { value: SkipReason.BUSINESS_CLOSED, label: 'Business closed' },
  { value: SkipReason.OTHER, label: 'Other' },
];

export default function ArrivedScreen() {
  const { stopId } = useLocalSearchParams<{ stopId: string }>();
  const router = useRouter();
  const { stops, markStopSkipped, markStopCompleted, setFlowStep } = useActiveJobStore();
  const [selectedReason, setSelectedReason] = useState<SkipReason | null>(null);
  const [skipNote, setSkipNote] = useState('');
  const [showSkipPanel, setShowSkipPanel] = useState(false);
  const [skipError, setSkipError] = useState('');

  const { colors, spacing, radius } = useTheme();
  const stop = stops.find((s) => s.id === stopId);

  const { mutate: skip, isPending: isSkipping } = useMutation({
    mutationFn: () => stopsApi.skip(
      stopId,
      selectedReason!,
      selectedReason === SkipReason.OTHER ? skipNote.trim() : undefined,
    ),
    onSuccess: () => {
      markStopSkipped(stopId);
      router.replace('/active');
    },
    onError: (err) => {
      setSkipError(getErrorMessage(err));
    },
  });

  function handleSkip() {
    if (!selectedReason) {
      setSkipError('Please select a reason for skipping this stop.');
      return;
    }
    if (selectedReason === SkipReason.OTHER && skipNote.trim().length < 3) {
      setSkipError('Please provide a note (at least 3 characters) when selecting Other.');
      return;
    }
    setSkipError('');
    skip();
  }

  const { mutate: completeStop, isPending: isCompleting } = useMutation({
    mutationFn: async () => {
      // Ensure stop is in ARRIVED status before completing
      try { await stopsApi.arrive(stopId); } catch { /* already arrived -- ok */ }
      return stopsApi.complete(stopId, true);
    },
    onSuccess: () => {
      showSuccessToast('Delivered', 'Moving to next stop');
      markStopCompleted(stopId);
      router.replace('/active');
    },
    onError: (err) => {
      showErrorToast('Failed to Complete', getErrorMessage(err));
    },
  });

  function proceedToPhoto() {
    setFlowStep('photo');
    router.push(`/active/stop/${stopId}/photo`);
  }

  if (!stop) return null;

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.background }]} edges={['top', 'bottom']}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
        {/* Arrived indicator */}
        <FadeInView delay={0}>
          <View style={[styles.arrivedBadge, { backgroundColor: colors.successLight }]}>
            <View style={[styles.arrivedDot, { backgroundColor: colors.successAccent }]} />
            <Text style={[styles.arrivedText, { color: colors.success }]}>You've arrived</Text>
          </View>
        </FadeInView>

        {/* Stop details */}
        <FadeInView delay={100}>
        <View style={[styles.stopCard, { backgroundColor: colors.surface }]}>
          <View style={[styles.stopIconWrap, { backgroundColor: colors.primaryLight }]}>
            <MapPin size={22} color={colors.primary} />
          </View>
          <Text style={[styles.recipientName, { color: colors.text }]}>{stop.recipientName}</Text>
          <Text style={[styles.address, { color: colors.textSecondary }]}>{stop.address}</Text>

          <View style={[styles.divider, { backgroundColor: colors.background }]} />

          <View style={styles.packageRow}>
            <Package size={15} color={colors.textSecondary} />
            <Text style={[styles.packageText, { color: colors.textSecondary }]}>
              {stop.totalPackages ?? 0} package{(stop.totalPackages ?? 0) !== 1 ? 's' : ''} to deliver
            </Text>
          </View>

          {stop.notes && (
            <View style={[styles.notesBanner, { backgroundColor: colors.warningLight }]}>
              <AlertCircle size={14} color={colors.warningBannerText} />
              <Text style={[styles.notesText, { color: colors.warningBannerText }]}>{stop.notes}</Text>
            </View>
          )}
        </View>
        </FadeInView>

        {/* Skip panel */}
        {showSkipPanel && (
          <View style={[styles.skipPanel, { backgroundColor: colors.surface }]}>
            <View style={styles.skipPanelHeader}>
              <Text style={[styles.skipPanelTitle, { color: colors.text }]}>Reason for skipping</Text>
              <Pressable
                onPress={() => { setShowSkipPanel(false); setSelectedReason(null); setSkipNote(''); setSkipError(''); }}
                hitSlop={8}
                accessibilityLabel="Close skip panel"
                accessibilityRole="button"
              >
                <X size={18} color={colors.textSecondary} />
              </Pressable>
            </View>
            <View style={styles.reasonGrid}>
              {SKIP_REASONS.map((r) => (
                <Pressable
                  key={r.value}
                  onPress={() => setSelectedReason(r.value)}
                  style={[
                    styles.reasonChip,
                    { borderColor: colors.border, backgroundColor: colors.surfaceSecondary },
                    selectedReason === r.value && { borderColor: colors.error, backgroundColor: colors.errorLight },
                  ]}
                  accessibilityRole="button"
                  accessibilityLabel={r.label}
                  accessibilityState={{ selected: selectedReason === r.value }}
                >
                  <Text style={[
                    styles.reasonChipText,
                    { color: colors.textSecondary },
                    selectedReason === r.value && { color: colors.error },
                  ]}>
                    {r.label}
                  </Text>
                </Pressable>
              ))}
            </View>
            {selectedReason === SkipReason.OTHER && (
              <TextInput
                style={[styles.skipInput, { backgroundColor: colors.surfaceSecondary, borderColor: colors.border, color: colors.text }]}
                placeholder="Please describe the reason..."
                placeholderTextColor={colors.textMuted}
                value={skipNote}
                onChangeText={setSkipNote}
                multiline
                numberOfLines={2}
              />
            )}
            {skipError ? (
              <Text style={[styles.skipErrorText, { color: colors.error }]}>{skipError}</Text>
            ) : null}
            <Pressable
              onPress={handleSkip}
              disabled={isSkipping || !selectedReason}
              style={[
                styles.confirmSkipBtn,
                { backgroundColor: colors.error },
                (isSkipping || !selectedReason) && { backgroundColor: colors.errorMuted },
              ]}
              accessibilityRole="button"
              accessibilityLabel={isSkipping ? 'Skipping stop' : 'Confirm skip'}
            >
              <Text style={styles.confirmSkipBtnText}>
                {isSkipping ? 'Skipping...' : 'Confirm Skip'}
              </Text>
            </Pressable>
          </View>
        )}
      </ScrollView>

      {/* Action footer */}
      <View style={[styles.footer, { borderTopColor: colors.border }]}>
        {/* Photo btn keeps blue/white */}
        <AnimatedPressable onPress={proceedToPhoto} style={[styles.photoBtn, { backgroundColor: colors.primary, shadowColor: colors.primary }]} haptic accessibilityRole="button" accessibilityLabel="Take delivery photo and mark as delivered">
          <Camera size={20} color={colors.surface} />
          <Text style={styles.photoBtnText}>Take Photo & Deliver</Text>
        </AnimatedPressable>

        <AnimatedPressable
          onPress={() => completeStop()}
          disabled={isCompleting}
          style={[styles.completeDirectBtn, { backgroundColor: colors.successLight, borderColor: colors.successBorder }]}
          accessibilityRole="button"
          accessibilityLabel={isCompleting ? 'Completing delivery' : 'Mark stop as delivered without photo'}
        >
          <CheckCircle size={16} color={colors.success} />
          <Text style={[styles.completeDirectBtnText, { color: colors.success }]}>
            {isCompleting ? 'Completing...' : 'Mark as Delivered'}
          </Text>
        </AnimatedPressable>

        {!showSkipPanel && (
          <Pressable onPress={() => setShowSkipPanel(true)} style={[styles.skipBtn, { backgroundColor: colors.errorLight }]} accessibilityRole="button" accessibilityLabel="Skip this delivery stop">
            <SkipForward size={15} color={colors.error} />
            <Text style={[styles.skipBtnText, { color: colors.error }]}>Skip This Stop</Text>
          </Pressable>
        )}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  scrollContent: { paddingHorizontal: 20, paddingTop: 12, paddingBottom: 16, gap: 14 },
  arrivedBadge: {
    flexDirection: 'row', alignItems: 'center', gap: 8,
    borderRadius: 20, paddingHorizontal: 14, paddingVertical: 8,
    alignSelf: 'flex-start',
  },
  arrivedDot: { width: 8, height: 8, borderRadius: 4 },
  arrivedText: { fontSize: 13, fontWeight: '700' },
  stopCard: {
    borderRadius: 22, padding: 24,
    shadowColor: '#000', shadowOpacity: 0.06, shadowRadius: 12, shadowOffset: { width: 0, height: 3 }, elevation: 3,
    alignItems: 'center',
  },
  stopIconWrap: {
    width: 60, height: 60, borderRadius: 30,
    alignItems: 'center', justifyContent: 'center', marginBottom: 14,
  },
  recipientName: { fontSize: 22, fontWeight: '800', textAlign: 'center', marginBottom: 6 },
  address: { fontSize: 14, textAlign: 'center', lineHeight: 20 },
  divider: { height: 1, width: '100%', marginVertical: 16 },
  packageRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  packageText: { fontSize: 14, fontWeight: '600' },
  notesBanner: {
    flexDirection: 'row', alignItems: 'flex-start', gap: 8,
    borderRadius: 12, padding: 12, marginTop: 14, width: '100%',
  },
  notesText: { flex: 1, fontSize: 13, lineHeight: 18 },
  skipPanel: {
    borderRadius: 18, padding: 18, gap: 12,
    shadowColor: '#000', shadowOpacity: 0.06, shadowRadius: 10, shadowOffset: { width: 0, height: 2 }, elevation: 2,
  },
  skipPanelHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  skipPanelTitle: { fontSize: 15, fontWeight: '700' },
  reasonGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  reasonChip: {
    paddingHorizontal: 14, paddingVertical: 10, borderRadius: 10,
    borderWidth: 1.5, minHeight: 44,
    alignItems: 'center', justifyContent: 'center',
  },
  reasonChipText: { fontSize: 13, fontWeight: '600' },
  skipInput: {
    borderRadius: 12, borderWidth: 1.5,
    paddingHorizontal: 14, paddingVertical: 12, fontSize: 15,
    minHeight: 80, textAlignVertical: 'top',
  },
  skipErrorText: { fontSize: 13 },
  confirmSkipBtn: {
    borderRadius: 12, height: 48,
    alignItems: 'center', justifyContent: 'center',
  },
  confirmSkipBtnDisabled: {},
  confirmSkipBtnText: { color: '#fff', fontSize: 15, fontWeight: '700' },
  footer: {
    paddingHorizontal: 20, paddingTop: 12, paddingBottom: 34, gap: 10,
    borderTopWidth: 1,
  },
  photoBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10,
    borderRadius: 16, height: 56,
    shadowOpacity: 0.35, shadowRadius: 12, shadowOffset: { width: 0, height: 4 },
  },
  photoBtnText: { color: '#fff', fontSize: 17, fontWeight: '700' },
  completeDirectBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
    borderWidth: 1.5,
    borderRadius: 14, height: 48,
  },
  completeDirectBtnText: { fontSize: 15, fontWeight: '700' },
  skipBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
    borderRadius: 14, height: 48,
  },
  skipBtnText: { fontSize: 14, fontWeight: '700' },
});
