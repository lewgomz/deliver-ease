import { create } from 'zustand';
import AsyncStorage from '@react-native-async-storage/async-storage';
import type { StopDto, PackageDto } from 'delivery-shared';

export type FlowStep = 'overview' | 'driving' | 'arrived' | 'scanning' | 'photo' | 'complete';

interface ActiveJobState {
  jobId: string | null;
  stops: StopDto[];
  packages: Record<string, PackageDto[]>;
  currentStopId: string | null;
  flowStep: FlowStep;
  completedStopIds: string[];
  skippedStopIds: string[];
  startedAt: string | null;
  payAmount: number | null;

  initJob: (jobId: string, stops: StopDto[], packages: Record<string, PackageDto[]>, payAmount?: number | null) => void;
  setFlowStep: (step: FlowStep) => void;
  setCurrentStop: (stopId: string) => void;
  markStopCompleted: (stopId: string) => void;
  markStopSkipped: (stopId: string) => void;
  updatePackage: (pkg: PackageDto) => void;
  reset: () => void;
  loadFromStorage: () => Promise<void>;
}

const STORAGE_KEY = '@active_job';

const initialState = {
  jobId: null as string | null,
  stops: [] as StopDto[],
  packages: {} as Record<string, PackageDto[]>,
  currentStopId: null as string | null,
  flowStep: 'overview' as FlowStep,
  completedStopIds: [] as string[],
  skippedStopIds: [] as string[],
  startedAt: null as string | null,
  payAmount: null as number | null,
};

function persist(state: typeof initialState): void {
  if (!state.jobId) {
    AsyncStorage.removeItem(STORAGE_KEY);
    return;
  }
  AsyncStorage.setItem(STORAGE_KEY, JSON.stringify({
    jobId: state.jobId,
    stops: state.stops,
    packages: state.packages,
    currentStopId: state.currentStopId,
    flowStep: state.flowStep,
    completedStopIds: state.completedStopIds,
    skippedStopIds: state.skippedStopIds,
    startedAt: state.startedAt,
    payAmount: state.payAmount,
  }));
}

export const useActiveJobStore = create<ActiveJobState>((set, get) => ({
  ...initialState,

  initJob: (jobId, stops, packages, payAmount) => {
    // Find first pending stop (not already completed/skipped)
    const firstPending = stops[0]?.id ?? null;
    const newState = {
      jobId,
      stops,
      packages,
      currentStopId: firstPending,
      flowStep: 'overview' as FlowStep,
      completedStopIds: [] as string[],
      skippedStopIds: [] as string[],
      startedAt: new Date().toISOString(),
      payAmount: payAmount ?? null,
    };
    set(newState);
    persist(newState);
  },

  setFlowStep: (flowStep) => {
    set({ flowStep });
    const state = get();
    persist({
      jobId: state.jobId,
      stops: state.stops,
      packages: state.packages,
      currentStopId: state.currentStopId,
      flowStep,
      completedStopIds: state.completedStopIds,
      skippedStopIds: state.skippedStopIds,
    });
  },

  setCurrentStop: (currentStopId) => {
    set({ currentStopId });
    const state = get();
    persist({ ...initialState, ...state, currentStopId });
  },

  markStopCompleted: (stopId) =>
    set((state) => {
      const completedStopIds = [...state.completedStopIds, stopId];
      const allDone = state.stops.every(
        (s) => completedStopIds.includes(s.id) || state.skippedStopIds.includes(s.id),
      );

      let newState: Partial<typeof initialState>;
      if (allDone) {
        newState = { completedStopIds, flowStep: 'complete', currentStopId: null };
      } else {
        const nextStop = state.stops.find(
          (s) => !completedStopIds.includes(s.id) && !state.skippedStopIds.includes(s.id),
        );
        newState = { completedStopIds, currentStopId: nextStop?.id ?? null, flowStep: 'driving' };
      }

      persist({
        jobId: state.jobId,
        stops: state.stops,
        packages: state.packages,
        currentStopId: newState.currentStopId ?? state.currentStopId,
        flowStep: (newState.flowStep ?? state.flowStep) as FlowStep,
        completedStopIds,
        skippedStopIds: state.skippedStopIds,
      });

      return newState;
    }),

  markStopSkipped: (stopId) =>
    set((state) => {
      const skippedStopIds = [...state.skippedStopIds, stopId];
      const allDone = state.stops.every(
        (s) => state.completedStopIds.includes(s.id) || skippedStopIds.includes(s.id),
      );

      let newState: Partial<typeof initialState>;
      if (allDone) {
        newState = { skippedStopIds, flowStep: 'complete', currentStopId: null };
      } else {
        const nextStop = state.stops.find(
          (s) => !state.completedStopIds.includes(s.id) && !skippedStopIds.includes(s.id),
        );
        newState = { skippedStopIds, currentStopId: nextStop?.id ?? null, flowStep: 'driving' };
      }

      persist({
        jobId: state.jobId,
        stops: state.stops,
        packages: state.packages,
        currentStopId: newState.currentStopId ?? state.currentStopId,
        flowStep: (newState.flowStep ?? state.flowStep) as FlowStep,
        completedStopIds: state.completedStopIds,
        skippedStopIds,
      });

      return newState;
    }),

  updatePackage: (pkg) =>
    set((state) => {
      const stopPackages = state.packages[pkg.stopId] ?? [];
      const exists = stopPackages.some((p) => p.id === pkg.id);
      const newPackages = {
        ...state.packages,
        [pkg.stopId]: exists
          ? stopPackages.map((p) => (p.id === pkg.id ? pkg : p))
          : [...stopPackages, pkg],
      };
      persist({ ...state, packages: newPackages } as typeof initialState);
      return { packages: newPackages };
    }),

  reset: () => {
    set(initialState);
    AsyncStorage.removeItem(STORAGE_KEY);
  },

  loadFromStorage: async () => {
    try {
      const raw = await AsyncStorage.getItem(STORAGE_KEY);
      if (raw) {
        const data = JSON.parse(raw);
        if (data.jobId) {
          set(data);
        }
      }
    } catch {
      // Storage read failed -- start fresh
    }
  },
}));
