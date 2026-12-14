import { create } from 'zustand';
import { VERIFICATION_STEPS } from '@utils/constants';

export const useVerificationStore = create((set, get) => ({
  currentStep: VERIFICATION_STEPS.DOCUMENT,
  isPanVerified: false,
  isBankVerified: false,
  isDocumentUploaded: false,
  isIdVerified: false,

  setCurrentStep: (step) => set({ currentStep: step }),

  setVerificationStatus: (status) => set({
    isPanVerified: status.is_pan_verified || false,
    isBankVerified: status.is_bank_details_verified || false,
    isDocumentUploaded: status.id_document_uploaded || status.is_id_verified || false,
    isIdVerified: status.is_id_verified || false,
  }),

  setPanVerified: (verified) => set({ isPanVerified: verified }),

  setBankVerified: (verified) => set({ isBankVerified: verified }),

  setDocumentUploaded: (uploaded) => set({ isDocumentUploaded: uploaded }),

  // Order: identity document (needed to work), then PAN and bank (needed to get paid).
  nextStep: () => {
    const { currentStep } = get();
    if (currentStep === VERIFICATION_STEPS.DOCUMENT) {
      set({ currentStep: VERIFICATION_STEPS.PAN });
    } else if (currentStep === VERIFICATION_STEPS.PAN) {
      set({ currentStep: VERIFICATION_STEPS.BANK });
    }
  },

  resetVerification: () => set({
    currentStep: VERIFICATION_STEPS.DOCUMENT,
    isPanVerified: false,
    isBankVerified: false,
    isDocumentUploaded: false,
    isIdVerified: false,
  }),
}));
