import React from 'react';
import { View, Text, Pressable, StyleSheet } from 'react-native';
import { ChevronRight } from 'lucide-react-native';
import { useTheme } from '../theme';

interface EmptyStateProps {
  icon: React.ComponentType<{ size: number; color: string }>;
  title: string;
  subtitle: string;
  ctaLabel?: string;
  ctaOnPress?: () => void;
}

export function EmptyState({ icon: Icon, title, subtitle, ctaLabel, ctaOnPress }: EmptyStateProps) {
  const { colors, spacing, radius, buttonHeight, typography, iconSize } = useTheme();

  return (
    <View style={[styles.container, { padding: spacing.xxxl }]}>
      <View
        style={[
          styles.iconWrap,
          {
            backgroundColor: colors.primaryLight,
            borderRadius: radius.lg,
            width: 64,
            height: 64,
            marginBottom: spacing.xl,
          },
        ]}
      >
        <Icon size={iconSize.nav} color={colors.primary} />
      </View>

      <Text
        style={[typography.cardTitle, { color: colors.text, textAlign: 'center', marginBottom: spacing.sm }]}
        accessibilityRole="header"
      >
        {title}
      </Text>

      <Text style={[typography.body, { color: colors.textSecondary, textAlign: 'center', marginBottom: spacing.xxl }]}>
        {subtitle}
      </Text>

      {ctaLabel && ctaOnPress && (
        <Pressable
          onPress={ctaOnPress}
          style={[
            styles.ctaButton,
            {
              backgroundColor: colors.primary,
              borderRadius: radius.md,
              height: buttonHeight.standard,
              paddingHorizontal: spacing.xxl,
            },
          ]}
          accessibilityRole="button"
          accessibilityLabel={ctaLabel}
        >
          <Text style={[typography.subtitle, { color: '#FFFFFF', marginRight: spacing.sm }]}>{ctaLabel}</Text>
          <ChevronRight size={iconSize.card} color="#FFFFFF" />
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconWrap: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  ctaButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
