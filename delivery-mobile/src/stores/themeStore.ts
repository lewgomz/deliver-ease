import { create } from 'zustand';
import AsyncStorage from '@react-native-async-storage/async-storage';

type ThemeMode = 'light' | 'dark';

interface ThemeState {
  mode: ThemeMode;
  setMode: (mode: ThemeMode) => void;
  toggle: () => void;
  loadFromStorage: () => Promise<void>;
}

const STORAGE_KEY = '@theme_mode';

export const useThemeStore = create<ThemeState>((set, get) => ({
  mode: 'light',

  setMode: (mode) => {
    set({ mode });
    AsyncStorage.setItem(STORAGE_KEY, mode);
  },

  toggle: () => {
    const next = get().mode === 'light' ? 'dark' : 'light';
    set({ mode: next });
    AsyncStorage.setItem(STORAGE_KEY, next);
  },

  loadFromStorage: async () => {
    try {
      const stored = await AsyncStorage.getItem(STORAGE_KEY);
      if (stored === 'light' || stored === 'dark') {
        set({ mode: stored });
      }
    } catch {
      // Default to light
    }
  },
}));

// ── Color tokens ──

interface AppColorTokens {
  background: string;
  surface: string;
  surfaceSecondary: string;
  text: string;
  textSecondary: string;
  textMuted: string;
  primary: string;
  primaryLight: string;
  primaryDark: string;
  primaryMuted: string;
  border: string;
  success: string;
  successAccent: string;
  successLight: string;
  successBorder: string;
  error: string;
  errorDark: string;
  errorLight: string;
  errorMuted: string;
  warning: string;
  warningAccent: string;
  warningLight: string;
  shadow: string;
  cardShadowOpacity: number;
  tabBarBg: string;
  statusBar: 'dark' | 'light';
  earningsCardBg: string;
  earningsCardText: string;
  earningsCardMuted: string;
  earningsCardBorder: string;
  skippedBg: string;
  skippedText: string;
  warningBannerBg: string;
  warningBannerText: string;
  loginHeroBg: string;
  purpleAccent: string;
  purpleLight: string;
  onPrimary: string;
  onSuccess: string;
}

const lightColors: AppColorTokens = {
  background: '#F1F5F9',
  surface: '#FFFFFF',
  surfaceSecondary: '#F8FAFC',
  text: '#0F172A',
  textSecondary: '#64748B',
  textMuted: '#64748B',
  primary: '#2563EB',
  primaryLight: '#EFF6FF',
  primaryDark: '#1E3A8A',
  primaryMuted: '#93C5FD',
  border: '#E2E8F0',
  success: '#16A34A',
  successAccent: '#22C55E',
  successLight: '#DCFCE7',
  successBorder: '#BBF7D0',
  error: '#DC2626',
  errorDark: '#DC2626',
  errorLight: '#FEE2E2',
  errorMuted: '#FCA5A5',
  warning: '#D97706',
  warningAccent: '#F59E0B',
  warningLight: '#FEF3C7',
  shadow: '#000',
  cardShadowOpacity: 0.05,
  tabBarBg: '#FFFFFF',
  statusBar: 'dark' as const,
  earningsCardBg: '#1E3A8A',
  earningsCardText: '#FFFFFF',
  earningsCardMuted: 'rgba(255,255,255,0.5)',
  earningsCardBorder: 'rgba(255,255,255,0.12)',
  skippedBg: '#FEF3C7',
  skippedText: '#92400E',
  warningBannerBg: '#FEF3C7',
  warningBannerText: '#92400E',
  loginHeroBg: '#0F172A',
  purpleAccent: '#7C3AED',
  purpleLight: '#EDE9FE',
  onPrimary: '#FFFFFF',
  onSuccess: '#FFFFFF',
};

const darkColors: AppColorTokens = {
  background: '#0F172A',
  surface: '#1E293B',
  surfaceSecondary: '#334155',
  text: '#F1F5F9',
  textSecondary: '#94A3B8',
  textMuted: '#64748B',
  primary: '#3B82F6',
  primaryLight: '#1E3A5F',
  primaryDark: '#60A5FA',
  primaryMuted: '#1E40AF',
  border: '#334155',
  success: '#22C55E',
  successAccent: '#4ADE80',
  successLight: '#14532D',
  successBorder: '#166534',
  error: '#F87171',
  errorDark: '#EF4444',
  errorLight: '#7F1D1D',
  errorMuted: '#991B1B',
  warning: '#FBBF24',
  warningAccent: '#F59E0B',
  warningLight: '#78350F',
  shadow: '#000',
  cardShadowOpacity: 0.2,
  tabBarBg: '#1E293B',
  statusBar: 'light' as const,
  earningsCardBg: '#1E293B',
  earningsCardText: '#F1F5F9',
  earningsCardMuted: '#64748B',
  earningsCardBorder: '#334155',
  skippedBg: '#78350F',
  skippedText: '#FBBF24',
  warningBannerBg: '#451A03',
  warningBannerText: '#FCD34D',
  loginHeroBg: '#0F172A',
  purpleAccent: '#A78BFA',
  purpleLight: '#1E3A5F',
  onPrimary: '#FFFFFF',
  onSuccess: '#FFFFFF',
};

export type AppColors = AppColorTokens;

export function useColors(): AppColors {
  const mode = useThemeStore((s) => s.mode);
  return mode === 'dark' ? darkColors : lightColors;
}
