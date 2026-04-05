import { useEffect } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { Stack, useRouter, useSegments } from 'expo-router';
import { GluestackUIProvider } from '@gluestack-ui/themed';
import { config } from '@gluestack-ui/config';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import Toast from 'react-native-toast-message';
import { useAuthStore } from '../src/stores/authStore';
import { useActiveJobStore } from '../src/stores/activeJobStore';
import { useThemeStore } from '../src/stores/themeStore';
import { ErrorBoundary } from '../src/components/ErrorBoundary';
import { useNotificationPrefsStore } from '../src/stores/notificationPrefsStore';
import { useOnboardingStore } from '../src/stores/onboardingStore';
import { useNetworkStatus } from '../src/hooks/useNetworkStatus';
import { useSSE } from '../src/hooks/useSSE';
import { useNotificationAlerts } from '../src/hooks/useNotificationAlerts';
import { setAuthLogoutCallback } from '../src/api/client';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: { retry: 2, staleTime: 10_000 },
    mutations: { retry: 1 },
  },
});

function AuthGate(): null {
  const { user, isLoading, logout } = useAuthStore();
  const { hasCompletedOnboarding, isLoading: onboardingLoading, loadForUser } = useOnboardingStore();
  const segments = useSegments();
  const router = useRouter();

  useEffect(() => {
    setAuthLogoutCallback(logout);
  }, [logout]);

  // Load onboarding state per user
  useEffect(() => {
    if (user?.id) {
      loadForUser(user.id);
    }
  }, [user?.id, loadForUser]);

  useEffect(() => {
    if (isLoading || onboardingLoading) return;
    const inAuthGroup = segments[0] === '(auth)';
    const inOnboarding = segments[0] === 'onboarding';
    if (!user && !inAuthGroup) {
      router.replace('/(auth)/login');
    } else if (user && inAuthGroup) {
      if (!hasCompletedOnboarding) {
        router.replace('/onboarding');
      } else {
        router.replace('/(app)');
      }
    } else if (user && !hasCompletedOnboarding && !inOnboarding && !inAuthGroup) {
      router.replace('/onboarding');
    }
  }, [user, isLoading, onboardingLoading, hasCompletedOnboarding, segments, router]);

  return null;
}

const TOAST_COLORS = {
  success: { bg: '#F0FDF4', border: '#BBF7D0', icon: '#16A34A' },
  error: { bg: '#FEF2F2', border: '#FECACA', icon: '#DC2626' },
  info: { bg: '#EFF6FF', border: '#BFDBFE', icon: '#2563EB' },
} as const;

function toastLayout(type: 'success' | 'error' | 'info', text1?: string, text2?: string) {
  const colors = TOAST_COLORS[type];
  return (
    <View style={[toastStyles.container, { backgroundColor: colors.bg, borderColor: colors.border }]}>
      <View style={[toastStyles.indicator, { backgroundColor: colors.icon }]} />
      <View style={toastStyles.content}>
        {text1 ? <Text style={toastStyles.title}>{text1}</Text> : null}
        {text2 ? <Text style={toastStyles.message}>{text2}</Text> : null}
      </View>
    </View>
  );
}

const toastStyles = StyleSheet.create({
  container: {
    flexDirection: 'row', alignItems: 'flex-start',
    marginHorizontal: 16, borderRadius: 14, borderWidth: 1,
    paddingVertical: 14, paddingRight: 16,
    shadowColor: '#000', shadowOpacity: 0.08, shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 }, elevation: 4,
    maxWidth: '95%',
  },
  indicator: { width: 4, borderRadius: 2, alignSelf: 'stretch', marginRight: 12, marginLeft: 12 },
  content: { flex: 1, gap: 2 },
  title: { fontSize: 15, fontWeight: '700', color: '#0F172A' },
  message: { fontSize: 14, color: '#475569', lineHeight: 20 },
});

function SSEListener(): null {
  useSSE();
  useNotificationAlerts();
  return null;
}

function OfflineBanner() {
  const isOnline = useNetworkStatus();
  if (isOnline) return null;
  return (
    <View style={{
      backgroundColor: '#EF4444', paddingVertical: 6, paddingHorizontal: 16,
      flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 6,
    }}>
      <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: '#FCA5A5' }} />
      <Text style={{ color: '#fff', fontSize: 12, fontWeight: '600' }}>No internet connection</Text>
    </View>
  );
}

export default function RootLayout() {
  const loadAuthFromStorage = useAuthStore((s) => s.loadFromStorage);
  const loadActiveJobFromStorage = useActiveJobStore((s) => s.loadFromStorage);
  const loadThemeFromStorage = useThemeStore((s) => s.loadFromStorage);
  const loadNotifPrefsFromStorage = useNotificationPrefsStore((s) => s.loadFromStorage);
  const themeMode = useThemeStore((s) => s.mode);

  useEffect(() => {
    loadAuthFromStorage();
    loadActiveJobFromStorage();
    loadThemeFromStorage();
    loadNotifPrefsFromStorage();
  }, [loadAuthFromStorage, loadActiveJobFromStorage, loadThemeFromStorage, loadNotifPrefsFromStorage]);

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <QueryClientProvider client={queryClient}>
        <GluestackUIProvider config={config}>
          <StatusBar style={themeMode === 'dark' ? 'light' : 'dark'} />
          <AuthGate />
          <SSEListener />
          <OfflineBanner />
          <ErrorBoundary level="root">
            <Stack screenOptions={{ headerShown: false }} />
          </ErrorBoundary>
          <Toast
            config={{
              success: ({ text1, text2, ...rest }) =>
                toastLayout('success', text1, text2),
              error: ({ text1, text2, ...rest }) =>
                toastLayout('error', text1, text2),
              info: ({ text1, text2, ...rest }) =>
                toastLayout('info', text1, text2),
            }}
          />
        </GluestackUIProvider>
      </QueryClientProvider>
    </GestureHandlerRootView>
  );
}
