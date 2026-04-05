import { create } from 'zustand';
import { useNotificationPrefsStore } from './notificationPrefsStore';

export type NotificationType =
  | 'routes_assigned'
  | 'routes_expiring'
  | 'job_action'
  | 'jobs_available';

export interface AppNotification {
  id: string;
  type: NotificationType;
  title: string;
  message: string;
  route: string;
  read: boolean;
  createdAt: string;
}

interface NotificationState {
  notifications: AppNotification[];
  addNotification: (n: Omit<AppNotification, 'id' | 'read' | 'createdAt'>) => void;
  markRead: (id: string) => void;
  markAllRead: () => void;
  clearAll: () => void;
}

const MAX_NOTIFICATIONS = 20;

let counter = 0;
function generateId(): string {
  counter += 1;
  return `notif-${Date.now()}-${counter}`;
}

export const useNotificationStore = create<NotificationState>((set) => ({
  notifications: [],

  addNotification: (n) =>
    set((state) => {
      if (!useNotificationPrefsStore.getState().isEnabled(n.type)) {
        return state;
      }
      const notification: AppNotification = {
        ...n,
        id: generateId(),
        read: false,
        createdAt: new Date().toISOString(),
      };
      const updated = [notification, ...state.notifications].slice(0, MAX_NOTIFICATIONS);
      return { notifications: updated };
    }),

  markRead: (id) =>
    set((state) => ({
      notifications: state.notifications.map((n) =>
        n.id === id ? { ...n, read: true } : n,
      ),
    })),

  markAllRead: () =>
    set((state) => ({
      notifications: state.notifications.map((n) => ({ ...n, read: true })),
    })),

  clearAll: () => set({ notifications: [] }),
}));

export function useUnreadCount(): number {
  return useNotificationStore((s) => s.notifications.filter((n) => !n.read).length);
}
