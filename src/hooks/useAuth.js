import { useAuthStore } from '@store/authStore';
import { isAccountReady } from '@utils/account';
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
      const verifiedUser = response?.user || response;
      setUser(verifiedUser);

      toast.success('Login successful!');

      navigate(isAccountReady(verifiedUser) ? '/dashboard' : '/verification', { replace: true });

      return { success: true, data: response };
    } catch (error) {
      const message = getApiErrorMessage(error);
      toast.error(message);
      return { success: false, error: message, fieldErrors: getApiFieldErrors(error) };
    }
  }, [phoneNumber, setUser, navigate]);

  const resendOtp = async () => {
    try {
      const response = await authApi.resendOtp(phoneNumber);
      toast.success('OTP resent successfully!');
      return { success: true, data: response };
    } catch (error) {
      const message = getApiErrorMessage(error);
      toast.error(message);
      return { success: false, error: message, fieldErrors: getApiFieldErrors(error) };
    }
  };

  const logout = async () => {
    try {
      await authApi.logout();
      clearAuth();
      toast.success('Logged out successfully');
      navigate('/login');
    } catch {
      toast.error('Could not sign out. Check your connection and try again.');
    }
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
