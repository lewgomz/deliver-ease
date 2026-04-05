import { View, Text, StyleSheet, Pressable } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Search, Navigation, ScanLine } from 'lucide-react-native';
import { useTheme } from '../../src/theme';
import { useOnboardingStore } from '../../src/stores/onboardingStore';

const STEPS = [
  { icon: Search, label: 'Browse Jobs', description: 'Find delivery routes near you' },
  { icon: Navigation, label: 'Accept & Drive', description: 'Pick up packages and hit the road' },
  { icon: ScanLine, label: 'Scan & Deliver', description: 'Confirm each drop-off with a scan' },
] as const;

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

export default function HowItWorksScreen() {
  const router = useRouter();
  const { colors, spacing, radius, shadow, typography } = useTheme();
  const completeOnboarding = useOnboardingStore((s) => s.completeOnboarding);

  const handleSkip = async () => {
    await completeOnboarding();
    router.replace('/(app)');
  };

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.background }]}>
      <View style={styles.content}>
        <Text style={[styles.title, { color: colors.text }]}>How It Works</Text>
        <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
          Three simple steps to start earning
        </Text>

        <View style={[styles.cardList, { gap: spacing.md }]}>
          {STEPS.map((step, idx) => {
            const Icon = step.icon;
            return (
              <View
                key={step.label}
                style={[
                  styles.card,
                  {
                    backgroundColor: colors.surface,
                    borderRadius: radius.lg,
                    padding: spacing.lg,
                    ...shadow.sm,
                  },
                ]}
              >
                <View style={[styles.iconCircle, { backgroundColor: colors.primaryLight }]}>
                  <Icon size={24} color={colors.primary} />
                </View>
                <View style={styles.cardText}>
                  <Text style={[typography.subtitle, { color: colors.text }]}>{step.label}</Text>
                  <Text style={[typography.body, { color: colors.textSecondary }]}>
                    {step.description}
                  </Text>
                </View>
                {idx < STEPS.length - 1 && (
                  <View style={[styles.connector, { backgroundColor: colors.border }]} />
                )}
              </View>
            );
          })}
        </View>
      </View>

      <View style={styles.footer}>
        <StepDots current={1} />
        <Pressable
          onPress={() => router.push('/onboarding/sample-delivery')}
          style={[styles.button, { backgroundColor: colors.primary, borderRadius: radius.lg }]}
          accessibilityRole="button"
          accessibilityLabel="Next step"
        >
          <Text style={[styles.buttonText, { color: colors.onPrimary }]}>Next</Text>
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
    paddingHorizontal: 24,
    paddingTop: 48,
  },
  title: {
    fontSize: 28,
    fontWeight: '800',
    textAlign: 'center',
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 16,
    textAlign: 'center',
    marginBottom: 32,
  },
  cardList: {
    paddingHorizontal: 8,
  },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    position: 'relative',
  },
  iconCircle: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardText: {
    flex: 1,
    gap: 2,
  },
  connector: {
    position: 'absolute',
    left: 39,
    bottom: -14,
    width: 2,
    height: 14,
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
