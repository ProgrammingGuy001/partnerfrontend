import { create } from 'zustand';

export const useUIStore = create((set) => ({
  // State
  // Closed by default: on phones the drawer would otherwise cover the first screen.
  // Desktop shows the sidebar regardless of this flag.
  sidebarOpen: false,
  modalOpen: false,
  modalContent: null,
  modalTitle: '',

  // Actions
  toggleSidebar: () => set((state) => ({ sidebarOpen: !state.sidebarOpen })),
  
  setSidebarOpen: (open) => set({ sidebarOpen: open }),

  openModal: (title, content) => set({
    modalOpen: true,
    modalTitle: title,
    modalContent: content,
  }),

  closeModal: () => set({
    modalOpen: false,
    modalTitle: '',
    modalContent: null,
  }),
}));