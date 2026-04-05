import { create } from 'zustand';

interface NewJobsState {
  recentJobIds: Set<string>;
  badgeCount: number;
  addRecentJob: (id: string) => void;
  isRecent: (id: string) => boolean;
  resetBadge: () => void;
  clearAll: () => void;
}

export const useNewJobsStore = create<NewJobsState>((set, get) => ({
  recentJobIds: new Set<string>(),
  badgeCount: 0,
  addRecentJob: (id) => {
    set((state) => {
      const updated = new Set(state.recentJobIds);
      updated.add(id);
      return { recentJobIds: updated, badgeCount: state.badgeCount + 1 };
    });
    setTimeout(() => {
      set((state) => {
        const updated = new Set(state.recentJobIds);
        updated.delete(id);
        return { recentJobIds: updated };
      });
    }, 5000);
  },
  isRecent: (id) => get().recentJobIds.has(id),
  resetBadge: () => set({ badgeCount: 0 }),
  clearAll: () => set({ recentJobIds: new Set(), badgeCount: 0 }),
}));
