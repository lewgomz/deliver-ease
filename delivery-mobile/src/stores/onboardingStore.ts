import { create } from 'zustand';
import AsyncStorage from '@react-native-async-storage/async-storage';

const ONBOARDING_PREFIX = 'delivery_onboarding:';

interface OnboardingState {
  hasCompletedOnboarding: boolean;
  currentStep: number;
  isLoading: boolean;
  currentUserId: string | null;
  completeOnboarding: () => Promise<void>;
  setStep: (step: number) => void;
  loadForUser: (userId: string) => Promise<void>;
}

export const useOnboardingStore = create<OnboardingState>((set, get) => ({
  hasCompletedOnboarding: false,
  currentStep: 0,
  isLoading: true,
  currentUserId: null,
  completeOnboarding: async () => {
    const userId = get().currentUserId;
    if (userId) {
      await AsyncStorage.setItem(`${ONBOARDING_PREFIX}${userId}`, 'true');
    }
    set({ hasCompletedOnboarding: true });
  },
  setStep: (step) => set({ currentStep: step }),
  loadForUser: async (userId: string) => {
    try {
      const value = await AsyncStorage.getItem(`${ONBOARDING_PREFIX}${userId}`);
      set({ hasCompletedOnboarding: value === 'true', isLoading: false, currentUserId: userId, currentStep: 0 });
    } catch {
      set({ isLoading: false, currentUserId: userId });
    }
  },
}));
