import { create } from 'zustand';
import AsyncStorage from '@react-native-async-storage/async-storage';

const PREFS_KEY = 'delivery_notification_prefs';

type NotificationType = 'routes_assigned' | 'routes_expiring' | 'job_action' | 'jobs_available';

interface NotificationPrefsState {
  preferences: Record<NotificationType, boolean>;
  isLoading: boolean;
  toggle: (type: NotificationType) => Promise<void>;
  isEnabled: (type: NotificationType) => boolean;
  loadFromStorage: () => Promise<void>;
}

const DEFAULT_PREFS: Record<NotificationType, boolean> = {
  routes_assigned: true,
  routes_expiring: true,
  job_action: true,
  jobs_available: true,
};

export const useNotificationPrefsStore = create<NotificationPrefsState>((set, get) => ({
  preferences: { ...DEFAULT_PREFS },
  isLoading: true,
  toggle: async (type) => {
    const current = get().preferences;
    const updated = { ...current, [type]: !current[type] };
    set({ preferences: updated });
    await AsyncStorage.setItem(PREFS_KEY, JSON.stringify(updated));
  },
  isEnabled: (type) => get().preferences[type] ?? true,
  loadFromStorage: async () => {
    try {
      const stored = await AsyncStorage.getItem(PREFS_KEY);
      if (stored) {
        const parsed = JSON.parse(stored);
        set({ preferences: { ...DEFAULT_PREFS, ...parsed }, isLoading: false });
      } else {
        set({ isLoading: false });
      }
    } catch {
      set({ isLoading: false });
    }
  },
}));
