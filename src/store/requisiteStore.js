import { create } from 'zustand';
import { persist } from 'zustand/middleware';

const newRequestId = () => {
  if (globalThis.crypto?.randomUUID) return globalThis.crypto.randomUUID();
  const b = globalThis.crypto.getRandomValues(new Uint8Array(16));
  b[6] = (b[6] & 0x0f) | 0x40; b[8] = (b[8] & 0x3f) | 0x80;
  const h = [...b].map((x) => x.toString(16).padStart(2, '0')).join('');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
};

const useRequisiteStore = create(
  persist(
    (set, get) => ({
      bomData: [],
      salesOrder: '',
      cabinetPosition: '',
      soDetails: null,
      bucket: [],
      // One id per order, made once and kept with the draft: a retry or an offline replay
      // sends the same id, so the server can tell it is the same order. Any edit starts a new order.
      clientRequestId: null,
      ensureRequestId: () => {
        const existing = get().clientRequestId;
        if (existing) return existing;
        const id = newRequestId();
        set({ clientRequestId: id });
        return id;
      },

      setBOMData: (data, salesOrder, cabinetPosition, soDetails = null) =>
        set({ bomData: data, salesOrder, cabinetPosition, soDetails, clientRequestId: null }),

      setSODetails: (soDetails) => set({ soDetails }),

      addToBucket: (item) =>
        set((state) => {
          if (state.bucket.some((b) => b.product_name === item.product_name)) return state;
          return {
            clientRequestId: null,
            bucket: [
              ...state.bucket,
              {
                product_name: item.product_name,
                quantity: item.quantity || 1,
                issue_description: item.issue_description || '',
                responsible_department: item.responsible_department || null,
                component_status: item.component_status || null,
              },
            ],
          };
        }),

      removeFromBucket: (productName) =>
        set((state) => ({ clientRequestId: null, bucket: state.bucket.filter((item) => item.product_name !== productName) })),

      updateBucketItem: (productName, updates) =>
        set((state) => ({
          clientRequestId: null,
          bucket: state.bucket.map((item) => (item.product_name === productName ? { ...item, ...updates } : item)),
        })),

      clearBucket: () => set({ bucket: [], bomData: [], salesOrder: '', cabinetPosition: '', soDetails: null, clientRequestId: null }),
    }),
    {
      name: 'requisite-storage', // localStorage
      partialize: (state) => ({
        bucket: state.bucket,
        salesOrder: state.salesOrder,
        cabinetPosition: state.cabinetPosition,
        soDetails: state.soDetails,
        clientRequestId: state.clientRequestId,
      }),
    },
  ),
);

export default useRequisiteStore;
