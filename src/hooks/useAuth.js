import { useAuthStore } from '@store/authStore';
import { isAccountReady } from '@utils/account';
import { wipeLocalUserData } from '@utils/localData';
import { authApi } from '@api/authApi';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { useCallback } from 'react';
import { getApiErrorMessage, getApiFieldErrors } from '@api/apiErrors';

export const useAuth = () => {
  const navigate = useNavigate();
  const {
    user,
    isAuthenticated,
    phoneNumber,
    setUser,
    setPhoneNumber,
    clearAuth,
  } = useAuthStore();

  const finishLogin = useCallback((response) => {
    const verifiedUser = response?.user || response;
    setUser(verifiedUser);

    toast.success('Login successful!');

    let returnTo = null;
    try { returnTo = sessionStorage.getItem('return-to'); sessionStorage.removeItem('return-to'); } catch { /* private mode */ }
    const safe = returnTo && returnTo.startsWith('/') && !returnTo.startsWith('//') && !/^\/(login|register|verify-otp)/.test(returnTo);
    navigate(isAccountReady(verifiedUser) ? (safe ? returnTo : '/dashboard') : '/verification', { replace: true });
  }, [setUser, navigate]);

  const register = async (userData) => {
    try {
      const response = await authApi.register(userData);
      setPhoneNumber(userData.phoneNumber);
      // The sign-up screen promises a code next, so ask for it now instead of sending
      // the new partner to the login screen to tap "Send code" again.
      try {
        await authApi.login(userData.phoneNumber);
      } catch {
        toast.success('Account created. Tap "Send code" to sign in.');
        navigate('/login');
        return { success: true, data: response };
      }
      toast.success('Account created. We sent you a code by SMS.');
      navigate('/verify-otp');
      return { success: true, data: response };
    } catch (error) {
      const message = getApiErrorMessage(error);
      toast.error(message);
      return { success: false, error: message, fieldErrors: getApiFieldErrors(error) };
    }
  };

  const login = async (phoneNumber) => {
    try {
      const response = await authApi.login(phoneNumber);
      // Only the test login number gets a session here; everyone else needs the code.
      if (response?.access_token) {
        finishLogin(response);
        return { success: true, data: response };
      }
      setPhoneNumber(phoneNumber);
      // The server answers the same for unknown numbers, so do not promise an SMS.
      toast.success('If this number has an account, you will get a code by SMS.');
      navigate('/verify-otp');
      return { success: true, data: response };
    } catch (error) {
      const message = getApiErrorMessage(error);
      toast.error(message);
      return { success: false, error: message, fieldErrors: getApiFieldErrors(error) };
    }
  };

  const verifyOtp = useCallback(async (otp) => {
    try {
      const response = await authApi.verifyOtp(phoneNumber, otp);
      finishLogin(response);

      return { success: true, data: response };
    } catch (error) {
      const message = getApiErrorMessage(error);
      toast.error(message);
      return { success: false, error: message, status: error?.status, fieldErrors: getApiFieldErrors(error) };
    }
  }, [phoneNumber, finishLogin]);

  const resendOtp = async () => {
    try {
      const response = await authApi.resendOtp(phoneNumber);
      toast.success('We sent a new code.');
      return { success: true, data: response };
    } catch (error) {
      const message = getApiErrorMessage(error);
      toast.error(message);
      return { success: false, error: message, fieldErrors: getApiFieldErrors(error) };
    }
  };

  // Local state goes first, so logging out works with no signal. The server call is best effort.
  const logout = async () => {
    const request = authApi.logout().catch(() => {});
    clearAuth();
    setPhoneNumber(null);
    try { sessionStorage.removeItem('return-to'); localStorage.removeItem('last-user-id'); } catch { /* private mode */ }
    await wipeLocalUserData();
    toast.success('You are logged out.');
    navigate('/login');
    await request;
  };

  return {
    user,
    isAuthenticated,
    phoneNumber,
    register,
    login,
    verifyOtp,
    resendOtp,
    logout,
  };
};
