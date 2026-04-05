import { View, Text, StyleSheet, Pressable } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Rocket } from 'lucide-react-native';
import { useTheme } from '../../src/theme';
import { useOnboardingStore } from '../../src/stores/onboardingStore';

function StepDots({ current }: { current: number }) {
  const { colors } = useTheme();
  return (
    <View style={styles.dots}>
      {[0, 1, 2].map((i) => (
        <View
          key={i}
          style={[
            styles.dot,
            { backgroundColor: i === current ? colors.primary : colors.border },
          ]}
        />
      ))}
    </View>
  );
}

export default function ReadyScreen() {
  const router = useRouter();
  const { colors, radius } = useTheme();
  const completeOnboarding = useOnboardingStore((s) => s.completeOnboarding);

  const handleStart = async () => {
    await completeOnboarding();
    router.replace('/(app)/jobs');
  };

  const handleSkip = async () => {
    await completeOnboarding();
    router.replace('/(app)');
  };

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.background }]}>
      <View style={styles.content}>
        <View style={[styles.iconWrap, { backgroundColor: colors.successLight }]}>
          <Rocket size={48} color={colors.success} />
        </View>
        <Text style={[styles.title, { color: colors.text }]}>You're All Set!</Text>
        <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
          Let's find your first job.
        </Text>
      </View>

      <View style={styles.footer}>
        <StepDots current={2} />
        <Pressable
          onPress={handleStart}
          style={[styles.button, { backgroundColor: colors.primary, borderRadius: radius.lg }]}
          accessibilityRole="button"
          accessibilityLabel="Find your first job"
        >
          <Text style={[styles.buttonText, { color: colors.onPrimary }]}>Find Jobs</Text>
        </Pressable>
        <Pressable onPress={handleSkip} accessibilityRole="button" accessibilityLabel="Skip onboarding">
          <Text style={[styles.skipText, { color: colors.textMuted }]}>Skip</Text>
        </Pressable>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  content: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 32,
  },
  iconWrap: {
    width: 96,
    height: 96,
    borderRadius: 48,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 32,
  },
  title: {
    fontSize: 28,
    fontWeight: '800',
    textAlign: 'center',
    marginBottom: 12,
  },
  subtitle: {
    fontSize: 16,
    textAlign: 'center',
    lineHeight: 24,
    maxWidth: 300,
  },
  footer: {
    paddingHorizontal: 24,
    paddingBottom: 32,
    gap: 16,
    alignItems: 'center',
  },
  dots: {
    flexDirection: 'row',
    gap: 8,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  button: {
    width: '100%',
    height: 56,
    alignItems: 'center',
    justifyContent: 'center',
  },
  buttonText: {
    fontSize: 17,
    fontWeight: '700',
  },
  skipText: {
    fontSize: 15,
    fontWeight: '500',
    paddingVertical: 8,
  },
});
