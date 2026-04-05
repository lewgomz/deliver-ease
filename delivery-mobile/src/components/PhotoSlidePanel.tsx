import React, { useState } from 'react';
import { View, Text, Image, Modal, Pressable, StyleSheet, ActivityIndicator, Dimensions } from 'react-native';
import Animated, { FadeIn, FadeOut, SlideInDown, SlideOutDown, Easing } from 'react-native-reanimated';
import { X, MapPin, Clock, Package, CheckCircle, SkipForward } from 'lucide-react-native';
import { useTheme } from '../theme';
import { formatTime } from '../utils/formatters';
import { useAuthStore } from '../stores/authStore';
import type { StopTimingDto } from 'delivery-shared';

const SCREEN_WIDTH = Dimensions.get('window').width;
const PHOTO_HEIGHT = SCREEN_WIDTH * 0.75;

interface PhotoSlidePanelProps {
  visible: boolean;
  stop: StopTimingDto | null;
  onClose: () => void;
}

export function PhotoSlidePanel({ visible, stop, onClose }: PhotoSlidePanelProps) {
  const { colors, spacing, radius, typography, iconSize } = useTheme();
  const [imageLoading, setImageLoading] = useState(true);
  const [imageError, setImageError] = useState(false);
  const accessToken = useAuthStore((s) => s.accessToken);

  if (!visible || !stop || !stop.photoUrl) return null;

  const isCompleted = stop.status === 'COMPLETED';
  const baseUri = stop.photoUrl.startsWith('http')
    ? stop.photoUrl
    : `${process.env.EXPO_PUBLIC_API_URL ?? 'http://localhost:3000'}${stop.photoUrl}`;
  const photoUri = accessToken ? `${baseUri}?token=${accessToken}` : baseUri;

  return (
    <Modal transparent visible={visible} animationType="none" onRequestClose={onClose}>
      <Animated.View entering={FadeIn.duration(120)} exiting={FadeOut.duration(100)} style={styles.overlay}>
        <Pressable style={styles.backdrop} onPress={onClose} />
        <Animated.View
          entering={SlideInDown.duration(200).easing(Easing.out(Easing.cubic))}
          exiting={SlideOutDown.duration(150).easing(Easing.in(Easing.cubic))}
          style={[
            styles.panel,
            {
              backgroundColor: colors.surface,
              borderTopLeftRadius: radius.xl,
              borderTopRightRadius: radius.xl,
            },
          ]}
        >
          {/* Header */}
          <View style={[styles.header, { padding: spacing.xl, paddingBottom: spacing.md }]}>
            <View style={{ flex: 1 }}>
              <Text style={[typography.cardTitle, { color: colors.text }]} numberOfLines={1}>
                {stop.recipientName}
              </Text>
              <View style={[styles.addressRow, { gap: spacing.xs, marginTop: spacing.xs }]}>
                <MapPin size={iconSize.inline - 4} color={colors.textMuted} />
                <Text style={[typography.caption, { color: colors.textMuted, flex: 1 }]} numberOfLines={1}>
                  {stop.address}
                </Text>
              </View>
            </View>
            <Pressable
              onPress={onClose}
              style={[styles.closeBtn, { backgroundColor: colors.surfaceSecondary, borderRadius: radius.md }]}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel="Close photo"
            >
              <X size={iconSize.card} color={colors.textSecondary} />
            </Pressable>
          </View>

          {/* Photo */}
          <View style={[styles.photoContainer, { marginHorizontal: spacing.xl, borderRadius: radius.lg, backgroundColor: colors.background }]}>
            {imageLoading && (
              <View style={styles.photoLoader}>
                <ActivityIndicator size="large" color={colors.primary} />
              </View>
            )}
            <Image
              source={{ uri: photoUri }}
              style={[styles.photo, { borderRadius: radius.lg }]}
              resizeMode="cover"
              onLoadStart={() => { setImageLoading(true); setImageError(false); }}
              onLoadEnd={() => setImageLoading(false)}
              onError={() => { setImageLoading(false); setImageError(true); }}
              accessibilityLabel={`Delivery photo for ${stop.recipientName}`}
            />
            {imageError && (
              <View style={[styles.photoLoader, { backgroundColor: colors.errorLight }]}>
                <Text style={[typography.caption, { color: colors.error, textAlign: 'center' }]}>
                  Failed to load photo
                </Text>
              </View>
            )}
          </View>

          {/* Stop details */}
          <View style={[styles.details, { padding: spacing.xl, gap: spacing.md }]}>
            <View style={[styles.detailChips, { gap: spacing.sm }]}>
              <View style={[styles.chip, { backgroundColor: isCompleted ? colors.successLight : colors.skippedBg, borderRadius: radius.sm, paddingHorizontal: spacing.sm, paddingVertical: spacing.xs, gap: spacing.xs }]}>
                {isCompleted
                  ? <CheckCircle size={iconSize.inline - 4} color={colors.success} />
                  : <SkipForward size={iconSize.inline - 4} color={colors.skippedText} />}
                <Text style={[typography.caption, { color: isCompleted ? colors.success : colors.skippedText, fontWeight: '700' }]}>
                  {isCompleted ? 'Delivered' : 'Skipped'}
                </Text>
              </View>

              {stop.durationMinutes != null && (
                <View style={[styles.chip, { backgroundColor: colors.primaryLight, borderRadius: radius.sm, paddingHorizontal: spacing.sm, paddingVertical: spacing.xs, gap: spacing.xs }]}>
                  <Clock size={iconSize.inline - 4} color={colors.primary} />
                  <Text style={[typography.caption, { color: colors.primary, fontWeight: '700' }]}>{stop.durationMinutes}m</Text>
                </View>
              )}

              <View style={[styles.chip, { backgroundColor: colors.primaryLight, borderRadius: radius.sm, paddingHorizontal: spacing.sm, paddingVertical: spacing.xs, gap: spacing.xs }]}>
                <Package size={iconSize.inline - 4} color={colors.primary} />
                <Text style={[typography.caption, { color: colors.primary, fontWeight: '700' }]}>{stop.totalPackages ?? 0} pkg</Text>
              </View>

              {stop.arrivedAt && (
                <View style={[styles.chip, { backgroundColor: colors.surfaceSecondary, borderRadius: radius.sm, paddingHorizontal: spacing.sm, paddingVertical: spacing.xs, gap: spacing.xs }]}>
                  <Clock size={iconSize.inline - 4} color={colors.textSecondary} />
                  <Text style={[typography.caption, { color: colors.textSecondary, fontWeight: '600' }]}>
                    {formatTime(stop.arrivedAt)}
                  </Text>
                </View>
              )}
            </View>
          </View>
        </Animated.View>
      </Animated.View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, justifyContent: 'flex-end' },
  backdrop: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(0,0,0,0.5)' },
  panel: { paddingBottom: 34, maxHeight: '85%' },
  header: { flexDirection: 'row', alignItems: 'flex-start' },
  addressRow: { flexDirection: 'row', alignItems: 'center' },
  closeBtn: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center', marginLeft: 12 },
  photoContainer: { overflow: 'hidden', position: 'relative' },
  photoLoader: { ...StyleSheet.absoluteFillObject, alignItems: 'center', justifyContent: 'center', zIndex: 1 },
  photo: { width: '100%', height: PHOTO_HEIGHT },
  details: {},
  detailChips: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center' },
  chip: { flexDirection: 'row', alignItems: 'center' },
});
