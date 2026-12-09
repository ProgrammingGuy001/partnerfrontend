import { create } from 'zustand';

export const useDashboardStore = create((set) => ({
  jobs: [],
  setJobs: (jobs) => set({ jobs }),
  resetDashboard: () => set({ jobs: [] }),
}));
