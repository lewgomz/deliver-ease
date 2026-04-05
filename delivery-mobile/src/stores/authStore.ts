import { create } from 'zustand';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SecureStore from 'expo-secure-store';
import type { UserDto } from 'delivery-shared';

interface AuthState {
  user: UserDto | null;
  accessToken: string | null;
  refreshToken: string | null;
  isLoading: boolean;
  setTokens: (accessToken: string, refreshToken: string, user: UserDto) => Promise<void>;
  logout: () => Promise<void>;
  loadFromStorage: () => Promise<void>;
}

export const useAuthStore = create<AuthState>((set) => ({
  user: null,
  accessToken: null,
  refreshToken: null,
  isLoading: true,

  setTokens: async (accessToken, refreshToken, user) => {
    await Promise.all([
      SecureStore.setItemAsync('accessToken', accessToken),
      SecureStore.setItemAsync('refreshToken', refreshToken),
      AsyncStorage.setItem('user', JSON.stringify(user)),
    ]);
    set({ accessToken, refreshToken, user });
  },

  logout: async () => {
    await Promise.all([
      SecureStore.deleteItemAsync('accessToken'),
      SecureStore.deleteItemAsync('refreshToken'),
      AsyncStorage.removeItem('user'),
    ]);
    set({ user: null, accessToken: null, refreshToken: null });
  },

  loadFromStorage: async () => {
    try {
      let [accessToken, refreshToken, userJson] = await Promise.all([
        SecureStore.getItemAsync('accessToken'),
        SecureStore.getItemAsync('refreshToken'),
        AsyncStorage.getItem('user'),
      ]);

      // Migration fallback: if SecureStore is empty, check AsyncStorage
      if (!accessToken) {
        const legacyAccess = await AsyncStorage.getItem('accessToken');
        const legacyRefresh = await AsyncStorage.getItem('refreshToken');
        if (legacyAccess) {
          accessToken = legacyAccess;
          refreshToken = legacyRefresh;
          // Migrate to SecureStore and clean up AsyncStorage
          await Promise.all([
            SecureStore.setItemAsync('accessToken', legacyAccess),
            legacyRefresh ? SecureStore.setItemAsync('refreshToken', legacyRefresh) : Promise.resolve(),
            AsyncStorage.multiRemove(['accessToken', 'refreshToken']),
          ]);
        }
      }

      const user = userJson ? (JSON.parse(userJson) as UserDto) : null;
      set({ accessToken, refreshToken, user, isLoading: false });
    } catch {
      set({ isLoading: false });
    }
  },
}));
