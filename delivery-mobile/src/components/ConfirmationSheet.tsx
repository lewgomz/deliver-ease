import React from 'react';
import { View, Text, Modal, Pressable, StyleSheet } from 'react-native';
import Animated, { FadeIn, FadeOut, SlideInDown, SlideOutDown, Easing } from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';
import { useTheme } from '../theme';

interface ConfirmationSheetProps {
  visible: boolean;
  title: string;
  description: string;
  consequence?: string;
  confirmLabel: string;
  confirmVariant?: 'destructive' | 'primary';
  cancelLabel?: string;
  onConfirm: () => void;
  onCancel: () => void;
}

export function ConfirmationSheet({
  visible,
  title,
  description,
  consequence,
  confirmLabel,
  confirmVariant = 'destructive',
  cancelLabel = 'Cancel',
  onConfirm,
  onCancel,
}: ConfirmationSheetProps) {
  const { colors, spacing, radius, buttonHeight, typography } = useTheme();

  const handleConfirm = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    onConfirm();
  };

  if (!visible) return null;

  const confirmBg = confirmVariant === 'destructive' ? colors.error : colors.primary;

  return (
    <Modal transparent visible={visible} animationType="none" onRequestClose={onCancel}>
      <Animated.View entering={FadeIn.duration(120)} exiting={FadeOut.duration(100)} style={styles.overlay}>
        <Pressable style={styles.backdrop} onPress={onCancel} />
        <Animated.View
          entering={SlideInDown.duration(200).easing(Easing.out(Easing.cubic))}
          exiting={SlideOutDown.duration(150).easing(Easing.in(Easing.cubic))}
          style={[
            styles.sheet,
            {
              backgroundColor: colors.surface,
              borderTopLeftRadius: radius.xl,
              borderTopRightRadius: radius.xl,
              padding: spacing.xxl,
            },
          ]}
        >
          <View style={[styles.handle, { backgroundColor: colors.border }]} />

          <Text
            style={[typography.title, { color: colors.text, marginBottom: spacing.sm }]}
            accessibilityRole="header"
          >
            {title}
          </Text>

          <Text style={[typography.body, { color: colors.textSecondary, marginBottom: spacing.lg }]}>
            {description}
          </Text>

          {consequence && (
            <View
              style={[
                styles.consequenceBox,
                {
                  backgroundColor: confirmVariant === 'destructive' ? colors.errorLight : colors.primaryLight,
                  borderRadius: radius.md,
                  padding: spacing.lg,
                  marginBottom: spacing.xl,
                },
              ]}
            >
              <Text style={[typography.bodyBold, { color: confirmVariant === 'destructive' ? colors.error : colors.primary }]}>
                {consequence}
              </Text>
            </View>
          )}

          <Pressable
            onPress={handleConfirm}
            style={[
              styles.button,
              {
                backgroundColor: confirmBg,
                borderRadius: radius.md,
                height: buttonHeight.standard,
                marginBottom: spacing.sm,
              },
            ]}
            accessibilityRole="button"
            accessibilityLabel={confirmLabel}
          >
            <Text style={[typography.subtitle, { color: '#FFFFFF' }]}>{confirmLabel}</Text>
          </Pressable>

          <Pressable
            onPress={onCancel}
            style={[
              styles.button,
              {
                backgroundColor: colors.surfaceSecondary,
                borderRadius: radius.md,
                height: buttonHeight.standard,
              },
            ]}
            accessibilityRole="button"
            accessibilityLabel={cancelLabel}
          >
            <Text style={[typography.subtitle, { color: colors.text }]}>{cancelLabel}</Text>
          </Pressable>
        </Animated.View>
      </Animated.View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  backdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0,0,0,0.4)',
  },
  sheet: {
    paddingBottom: 34,
  },
  handle: {
    width: 36,
    height: 4,
    borderRadius: 2,
    alignSelf: 'center',
    marginBottom: 20,
  },
  consequenceBox: {},
  button: {
    alignItems: 'center',
    justifyContent: 'center',
  },
});
