import { useState, useEffect } from 'react';
import { ScrollView, View, Text, StyleSheet, Switch } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import AsyncStorage from '@react-native-async-storage/async-storage';
import Constants from 'expo-constants';
import { ChevronLeft, ChevronRight, Bell, Vibrate, LogOut, Info, Moon, Sun } from 'lucide-react-native';
import { useAuthStore } from '../../src/stores/authStore';
import { useThemeStore } from '../../src/stores/themeStore';
import { useNotificationPrefsStore } from '../../src/stores/notificationPrefsStore';
import { useTheme } from '../../src/theme';
import { authApi } from '../../src/api/auth.api';
import { formatCurrency } from '../../src/utils/formatters';
import { FadeInView } from '../../src/components/animated/FadeInView';
import { AnimatedPressable } from '../../src/components/animated/AnimatedPressable';

const HAPTIC_PREF_KEY = '@pref_haptic_feedback';

export default function SettingsScreen() {
  const router = useRouter();
  const user = useAuthStore((s) => s.user);
  const logout = useAuthStore((s) => s.logout);
  const { data: stats } = useQuery({ queryKey: ['stats'], queryFn: authApi.getStats });
  const { colors, spacing, radius, shadow, typography, iconSize, touchTarget } = useTheme();
  const themeMode = useThemeStore((s) => s.mode);
  const toggleTheme = useThemeStore((s) => s.toggle);

  const [hapticEnabled, setHapticEnabled] = useState(true);
  const notifPrefs = useNotificationPrefsStore((s) => s.preferences);
  const toggleNotifPref = useNotificationPrefsStore((s) => s.toggle);

  const statsData = stats as { completedToday?: number; completedTotal?: number; earningsToday?: number } | undefined;

  useEffect(() => {
    AsyncStorage.getItem(HAPTIC_PREF_KEY).then((val) => {
      if (val !== null) setHapticEnabled(val === 'true');
    });
  }, []);

  function toggleHaptic(value: boolean) {
    setHapticEnabled(value);
    AsyncStorage.setItem(HAPTIC_PREF_KEY, String(value));
  }

  const initials = (user?.fullName ?? 'D')
    .split(' ')
    .map((n) => n[0])
    .join('')
    .toUpperCase()
    .slice(0, 2);

  const appVersion = Constants.expoConfig?.version ?? '1.0.0';

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.background }]} edges={['top']}>
      {/* Navbar */}
      <View style={styles.navbar}>
        <AnimatedPressable onPress={() => router.back()} style={styles.backBtn} hitSlop={8} accessibilityLabel="Go back" accessibilityRole="button">
          <ChevronLeft size={22} color={colors.text} />
        </AnimatedPressable>
        <Text style={[styles.navTitle, { color: colors.text }]}>Profile</Text>
        <View style={styles.backBtn} />
      </View>

      <ScrollView showsVerticalScrollIndicator={false}>
        {/* Hero card */}
        <FadeInView delay={0}>
          <View style={[styles.heroCard, { backgroundColor: colors.primaryDark }]}>
            <View style={styles.heroAvatar}>
              <Text style={[styles.heroAvatarText, { color: colors.onPrimary }]}>{initials}</Text>
            </View>
            <Text style={[styles.heroName, { color: colors.onPrimary }]}>{user?.fullName ?? 'Driver'}</Text>
            <Text style={styles.heroEmail}>{user?.email ?? ''}</Text>

            <View style={styles.statsRow}>
              <View style={styles.statItem}>
                <Text style={[styles.statNumber, { color: colors.onPrimary }]}>{statsData?.completedTotal ?? 0}</Text>
                <Text style={styles.statLabel}>Deliveries</Text>
              </View>
              <View style={styles.statDivider} />
              <View style={styles.statItem}>
                <Text style={[styles.statNumber, { color: colors.onPrimary }]}>{formatCurrency(statsData?.earningsToday ?? 0)}</Text>
                <Text style={styles.statLabel}>Today</Text>
              </View>
              <View style={styles.statDivider} />
              <View style={styles.statItem}>
                <Text style={[styles.statNumber, { color: colors.onPrimary }]}>{statsData?.completedToday ?? 0}</Text>
                <Text style={styles.statLabel}>Today</Text>
              </View>
            </View>
          </View>
        </FadeInView>

        <View style={styles.body}>
          {/* Preferences section */}
          <FadeInView delay={100}>
            <Text style={[styles.sectionLabel, { color: colors.textMuted }]}>PREFERENCES</Text>
            <View style={[styles.sectionCard, { backgroundColor: colors.surface }, shadow.sm]}>
              <View style={styles.settingsRow}>
                <View style={[styles.settingsIcon, { backgroundColor: colors.primaryLight }]}>
                  <Vibrate size={16} color={colors.primary} />
                </View>
                <View style={styles.settingsTextWrap}>
                  <Text style={[styles.settingsTitle, { color: colors.text }]}>Haptic Feedback</Text>
                  <Text style={[styles.settingsSubtitle, { color: colors.textMuted }]}>Vibration on scan & actions</Text>
                </View>
                <Switch
                  value={hapticEnabled}
                  onValueChange={toggleHaptic}
                  trackColor={{ false: colors.border, true: colors.primaryMuted }}
                  thumbColor={hapticEnabled ? colors.primary : colors.textMuted}
                />
              </View>

              <View style={[styles.rowDivider, { backgroundColor: colors.border }]} />

              <View style={styles.settingsRow}>
                <View style={[styles.settingsIcon, { backgroundColor: colors.purpleLight }]}>
                  {themeMode === 'dark' ? <Moon size={16} color={colors.purpleAccent} /> : <Sun size={16} color={colors.purpleAccent} />}
                </View>
                <View style={styles.settingsTextWrap}>
                  <Text style={[styles.settingsTitle, { color: colors.text }]}>Dark Mode</Text>
                  <Text style={[styles.settingsSubtitle, { color: colors.textMuted }]}>{themeMode === 'dark' ? 'On' : 'Off'}</Text>
                </View>
                <Switch
                  value={themeMode === 'dark'}
                  onValueChange={toggleTheme}
                  trackColor={{ false: colors.border, true: colors.purpleAccent }}
                  thumbColor={themeMode === 'dark' ? colors.purpleAccent : colors.textMuted}
                />
              </View>

            </View>
          </FadeInView>

          {/* Notifications section */}
          <FadeInView delay={150}>
            <Text style={[styles.sectionLabel, { color: colors.textMuted }]}>NOTIFICATIONS</Text>
            <View style={[styles.sectionCard, { backgroundColor: colors.surface }, shadow.sm]}>
              <View style={styles.settingsRow}>
                <View style={[styles.settingsIcon, { backgroundColor: colors.primaryLight }]}>
                  <Bell size={16} color={colors.primary} />
                </View>
                <View style={styles.settingsTextWrap}>
                  <Text style={[styles.settingsTitle, { color: colors.text }]}>New Jobs Available</Text>
                  <Text style={[styles.settingsSubtitle, { color: colors.textMuted }]}>When new delivery jobs are posted</Text>
                </View>
                <Switch
                  value={notifPrefs.jobs_available}
                  onValueChange={() => toggleNotifPref('jobs_available')}
                  trackColor={{ false: colors.border, true: colors.primaryMuted }}
                  thumbColor={notifPrefs.jobs_available ? colors.primary : colors.textMuted}
                />
              </View>
              <View style={[styles.rowDivider, { backgroundColor: colors.border }]} />
              <View style={styles.settingsRow}>
                <View style={[styles.settingsIcon, { backgroundColor: colors.successLight }]}>
                  <Bell size={16} color={colors.success} />
                </View>
                <View style={styles.settingsTextWrap}>
                  <Text style={[styles.settingsTitle, { color: colors.text }]}>Routes Assigned</Text>
                  <Text style={[styles.settingsSubtitle, { color: colors.textMuted }]}>When routes are assigned to you</Text>
                </View>
                <Switch
                  value={notifPrefs.routes_assigned}
                  onValueChange={() => toggleNotifPref('routes_assigned')}
                  trackColor={{ false: colors.border, true: colors.primaryMuted }}
                  thumbColor={notifPrefs.routes_assigned ? colors.primary : colors.textMuted}
                />
              </View>
              <View style={[styles.rowDivider, { backgroundColor: colors.border }]} />
              <View style={styles.settingsRow}>
                <View style={[styles.settingsIcon, { backgroundColor: colors.warningLight }]}>
                  <Bell size={16} color={colors.warning} />
                </View>
                <View style={styles.settingsTextWrap}>
                  <Text style={[styles.settingsTitle, { color: colors.text }]}>Routes Expiring</Text>
                  <Text style={[styles.settingsSubtitle, { color: colors.textMuted }]}>When accepted routes are about to expire</Text>
                </View>
                <Switch
                  value={notifPrefs.routes_expiring}
                  onValueChange={() => toggleNotifPref('routes_expiring')}
                  trackColor={{ false: colors.border, true: colors.primaryMuted }}
                  thumbColor={notifPrefs.routes_expiring ? colors.primary : colors.textMuted}
                />
              </View>
              <View style={[styles.rowDivider, { backgroundColor: colors.border }]} />
              <View style={styles.settingsRow}>
                <View style={[styles.settingsIcon, { backgroundColor: colors.surfaceSecondary }]}>
                  <Bell size={16} color={colors.textSecondary} />
                </View>
                <View style={styles.settingsTextWrap}>
                  <Text style={[styles.settingsTitle, { color: colors.text }]}>Job Actions</Text>
                  <Text style={[styles.settingsSubtitle, { color: colors.textMuted }]}>Updates on job status changes</Text>
                </View>
                <Switch
                  value={notifPrefs.job_action}
                  onValueChange={() => toggleNotifPref('job_action')}
                  trackColor={{ false: colors.border, true: colors.primaryMuted }}
                  thumbColor={notifPrefs.job_action ? colors.primary : colors.textMuted}
                />
              </View>
            </View>
          </FadeInView>

          {/* Account section */}
          <FadeInView delay={200}>
            <Text style={[styles.sectionLabel, { color: colors.textMuted }]}>ACCOUNT</Text>
            <View style={[styles.sectionCard, { backgroundColor: colors.surface }, shadow.sm]}>
              <AnimatedPressable style={styles.settingsRow} onPress={logout} accessibilityLabel="Sign out" accessibilityRole="button">
                <View style={[styles.settingsIcon, { backgroundColor: colors.errorLight }]}>
                  <LogOut size={iconSize.inline} color={colors.error} />
                </View>
                <View style={styles.settingsTextWrap}>
                  <Text style={[styles.settingsTitle, { color: colors.error }]}>Sign Out</Text>
                  <Text style={[styles.settingsSubtitle, { color: colors.textMuted }]}>End your session</Text>
                </View>
              </AnimatedPressable>
            </View>
          </FadeInView>

          {/* App section */}
          <FadeInView delay={300}>
            <Text style={[styles.sectionLabel, { color: colors.textMuted }]}>APP</Text>
            <View style={[styles.sectionCard, { backgroundColor: colors.surface }, shadow.sm]}>
              <View style={styles.settingsRow}>
                <View style={[styles.settingsIcon, { backgroundColor: colors.surfaceSecondary }]}>
                  <Info size={16} color={colors.textSecondary} />
                </View>
                <View style={styles.settingsTextWrap}>
                  <Text style={[styles.settingsTitle, { color: colors.text }]}>Version</Text>
                </View>
                <Text style={[styles.versionText, { color: colors.textMuted }]}>{appVersion}</Text>
              </View>
            </View>
          </FadeInView>
        </View>
      </ScrollView>
    </SafeAreaView>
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
  heroCard: {
    marginHorizontal: 20, borderRadius: 22, padding: 24, alignItems: 'center',
  },
  heroAvatar: {
    width: 56, height: 56, borderRadius: 28,
    backgroundColor: 'rgba(255,255,255,0.2)',
    borderWidth: 2, borderColor: 'rgba(255,255,255,0.4)',
    alignItems: 'center', justifyContent: 'center', marginBottom: 12,
  },
  heroAvatarText: { fontSize: 18, fontWeight: '800' },
  heroName: { fontSize: 22, fontWeight: '700', marginBottom: 2 },
  heroEmail: { color: 'rgba(255,255,255,0.6)', fontSize: 14 },
  statsRow: {
    flexDirection: 'row', alignItems: 'center',
    marginTop: 20, paddingTop: 18, borderTopWidth: 1,
    borderTopColor: 'rgba(255,255,255,0.15)', width: '100%',
  },
  statItem: { flex: 1, alignItems: 'center' },
  statNumber: { fontSize: 20, fontWeight: '800', letterSpacing: -0.5 },
  statLabel: { color: 'rgba(255,255,255,0.55)', fontSize: 11, marginTop: 2 },
  statDivider: { width: 1, height: 30, backgroundColor: 'rgba(255,255,255,0.15)' },
  body: { paddingHorizontal: 20, paddingTop: 24, paddingBottom: 40 },
  sectionLabel: {
    fontSize: 12, fontWeight: '700', letterSpacing: 1,
    marginBottom: 10, marginTop: 4,
  },
  sectionCard: {
    borderRadius: 18, overflow: 'hidden',
    marginBottom: 20,
  },
  settingsRow: {
    flexDirection: 'row', alignItems: 'center', gap: 12, padding: 16,
  },
  settingsIcon: {
    width: 36, height: 36, borderRadius: 10,
    alignItems: 'center', justifyContent: 'center',
  },
  settingsTextWrap: { flex: 1 },
  settingsTitle: { fontSize: 15, fontWeight: '600' },
  settingsSubtitle: { fontSize: 12, marginTop: 1 },
  rowDivider: { height: 1, marginHorizontal: 16 },
  versionText: { fontSize: 14, fontWeight: '500' },
});
