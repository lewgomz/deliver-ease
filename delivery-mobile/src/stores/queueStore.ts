import { create } from 'zustand';
import { areIntervalsOverlapping } from 'date-fns';
import type { JobDto } from 'delivery-shared';

interface QueueState {
  acceptedJobs: JobDto[];
  setJobs: (jobs: JobDto[]) => void;
  addJob: (job: JobDto) => void;
  removeJob: (jobId: string) => void;
  updateJob: (job: JobDto) => void;
  wouldOverlap: (candidate: JobDto) => boolean;
}

export const useQueueStore = create<QueueState>((set, get) => ({
  acceptedJobs: [],

  setJobs: (jobs) => set({ acceptedJobs: jobs }),

  addJob: (job) =>
    set((state) => ({
      acceptedJobs: [...state.acceptedJobs, job],
    })),

  removeJob: (jobId) =>
    set((state) => ({
      acceptedJobs: state.acceptedJobs.filter((j) => j.id !== jobId),
    })),

  updateJob: (job) =>
    set((state) => ({
      acceptedJobs: state.acceptedJobs.map((j) => (j.id === job.id ? job : j)),
    })),

  wouldOverlap: (candidate) => {
    const { acceptedJobs } = get();
    const activeJobs = acceptedJobs.filter(
      (j) => j.status === 'ACCEPTED' || j.status === 'IN_PROGRESS',
    );
    return activeJobs.some((existing) =>
      areIntervalsOverlapping(
        { start: new Date(candidate.scheduledStart), end: new Date(candidate.scheduledEnd) },
        { start: new Date(existing.scheduledStart), end: new Date(existing.scheduledEnd) },
        { inclusive: false },
      ),
    );
  },
}));
