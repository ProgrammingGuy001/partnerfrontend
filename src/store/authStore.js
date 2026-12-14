import { create } from 'zustand';

// Clean up older versions that stored profiles and bearer tokens on shared devices.
const clearLegacyStorage = () => {
  try {
    localStorage.removeItem('auth-token');
    localStorage.removeItem('cached-user-profile');
    localStorage.removeItem('auth-storage');
  } catch { /* Storage can be unavailable in private browsing. */ }
};

// The number being signed in survives a reload on the code screen; sessionStorage dies with the tab.
const PHONE_KEY = 'otp-phone';
const readPhone = () => { try { return sessionStorage.getItem(PHONE_KEY); } catch { return null; } };
const writePhone = (value) => {
  try { if (value) sessionStorage.setItem(PHONE_KEY, value); else sessionStorage.removeItem(PHONE_KEY); } catch { /* private mode */ }
};

export const useAuthStore = create((set) => ({
  user: null,
  phoneNumber: readPhone(),
  isAuthenticated: false,
  isAuthResolved: false,

  clearLegacyStorage,

  setUser: (user) => {
    clearLegacyStorage();
    // OTP responses also serve mobile clients; browser auth stays in HttpOnly cookies.
    const profile = { ...user };
    delete profile.access_token;
    delete profile.refresh_token;
    delete profile.token_type;
    writePhone(null);
    set({ user: profile, isAuthenticated: true, isAuthResolved: true, phoneNumber: null });
  },

  setPhoneNumber: (phoneNumber) => { writePhone(phoneNumber); set({ phoneNumber }); },

  clearAuth: () => {
    clearLegacyStorage();
    // The phone stays: the first /me check on a reload of the code screen also lands here.
    set({ user: null, isAuthenticated: false, isAuthResolved: true });
  },
}));
