// stores/checklistStore.js
import { create } from 'zustand';
import { devtools } from 'zustand/middleware';
import { checklistApi } from '../api/checklistApi';
import { getApiErrorMessage } from '../api/apiErrors';

/**
 * Zustand Store for Checklist Management
 * 
 * Features:
 * - Each item saves on its own (optimistic, a failure only reverts that item)
 */

const useChecklistStore = create(
  devtools(
    (set, get) => ({
      // ==================== State ====================
      
      // Current checklist data
      checklist: null,
      items: [],
      stats: {
        totalItems: 0,
        checkedCount: 0,
        pendingCount: 0,
        approvedCount: 0,
        completionPercentage: 0,
      },
      
      // Job information
      jobId: null,
      jobTitle: '',
      
      // UI state
      isLoading: false,
      isSaving: false,
      error: null,
      warning: null,
      
      // ==================== Actions ====================
      
      /**
       * Fetch complete checklist with all items
       */
      fetchChecklist: async (jobId, checklistId) => {
        // A reload while the page is showing keeps it on screen, so unsaved notes are not wiped.
        set({ isLoading: !get().checklist, error: null, warning: null });
        
        try {
          const data = await checklistApi.getChecklist(jobId, checklistId);
          
          set({
            checklist: data.checklist,
            items: data.items,
            stats: {
              totalItems: data.total_items,
              checkedCount: data.checked_count,
              pendingCount: data.pending_count,
              approvedCount: data.approved_count,
              completionPercentage: data.completion_percentage,
            },
            jobId: data.job_id,
            jobTitle: data.job_title,
            isLoading: false,
          });
        } catch (error) {
          set({
            error: getApiErrorMessage(error),
            isLoading: false,
          });
          throw error;
        }
      },
      
      /**
       * Save one item. The change shows at once; if the save fails only this
       * item's changed fields go back, so other items are never affected.
       */
      saveItem: async (itemId, changes) => {
        const { jobId, checklist, items } = get();
        const before = items.find((item) => item.id === itemId);
        if (!before) return;

        const patch = (fields) => {
          const next = get().items.map((item) => (item.id === itemId ? { ...item, ...fields } : item));
          set({ items: next, stats: calculateStats(next) });
        };

        patch(changes);
        try {
          const response = await checklistApi.batchUpdate(jobId, checklist.id, {
            updates: [{ checklist_item_id: itemId, ...changes }],
          });
          set({
            stats: {
              totalItems: response.total_items,
              checkedCount: response.checked_count,
              pendingCount: response.pending_count,
              approvedCount: response.approved_count,
              completionPercentage: response.completion_percentage,
            },
          });
          return response;
        } catch (error) {
          patch(Object.fromEntries(Object.keys(changes).map((key) => [key, before[key]])));
          throw error;
        }
      },

      /**
       * Upload document for an item
       */
      uploadDocument: async (itemId, file, comment = null, onUploaded = null) => {
        const { jobId, checklist } = get();
        
        set({ isSaving: true, error: null, warning: null });
        
        try {
          const response = await checklistApi.uploadDocument(
            jobId,
            checklist.id,
            itemId,
            file,
            comment,
            onUploaded
          );
          
          // Update the specific item with new document link
          const { items } = get();
          const updatedItems = items.map(item => {
            if (item.id === itemId) {
              return response.item;
            }
            return item;
          });
          
          set({
            items: updatedItems,
            stats: calculateStats(updatedItems),
            isSaving: false,
          });
          
          return response;
        } catch (error) {
          // The item shows its own error; a page-level error here would replace the page.
          set({ isSaving: false });
          throw error;
        }
      },

      uploadChecklistDocument: async (file) => {
        const { jobId, checklist } = get();
        set({ isSaving: true, error: null, warning: null });
        try {
          const response = await checklistApi.uploadChecklistDocument(jobId, checklist.id, file);
          set({
            checklist: { ...checklist, completed_by_pdf: response.completed_by_pdf, document_link: response.document_link },
            isSaving: false,
          });
          return response;
        } catch (error) {
          set({ isSaving: false });
          throw error;
        }
      },
      
      /**
       * Clear error
       */
      clearError: () => {
        set({ error: null });
      },
      
      /**
       * Reset store (cleanup)
       */
      resetStore: () => {
        set({
          checklist: null,
          items: [],
          stats: {
            totalItems: 0,
            checkedCount: 0,
            pendingCount: 0,
            approvedCount: 0,
            completionPercentage: 0,
          },
          jobId: null,
          jobTitle: '',
          isLoading: false,
          isSaving: false,
          error: null,
          warning: null,
        });
      },
    }),
    { name: 'ChecklistStore' }
  )
);

// ==================== Helper Functions ====================

/**
 * Calculate statistics from items array
 */
/**
 * Calculate statistics from items array
 */
function calculateStats(items) {
  const total = items.length;
  
  if (total === 0) {
    return {
      totalItems: 0,
      checkedCount: 0,
      pendingCount: 0,
      approvedCount: 0,
      completionPercentage: 0,
    };
  }
  
  const checked = items.filter(item => item.checked).length;
  const pending = items.filter(item => item.checked && !item.is_approved).length;  // ✅ Fixed: pending = checked but not approved
  const approved = items.filter(item => item.is_approved).length;  // ✅ Fixed: use is_approved instead of status
  
  const completionPercentage = Math.round((approved / total) * 100);
  
  return {
    totalItems: total,
    checkedCount: checked,
    pendingCount: pending,
    approvedCount: approved,
    completionPercentage,
  };
}

// ==================== Selectors ====================

/**
 * Selector hooks for optimized re-renders
 */

export const useChecklist = () => useChecklistStore(state => state.checklist);
export const useItems = () => useChecklistStore(state => state.items);
export const useStats = () => useChecklistStore(state => state.stats);
export const useIsLoading = () => useChecklistStore(state => state.isLoading);
export const useIsSaving = () => useChecklistStore(state => state.isSaving);
export const useError = () => useChecklistStore(state => state.error);

export default useChecklistStore;
