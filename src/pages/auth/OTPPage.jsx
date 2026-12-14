import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import Button from '@components/common/Button';
import Card from '@components/common/Card';
import Input from '@components/common/Input';
import { useAuth } from '@hooks/useAuth';
import { otpSchema } from '@utils/schemas';
import AuthHeader from '../../components/auth/AuthHeader';

const OTPPage = () => {
  const navigate = useNavigate();
  const { verifyOtp, resendOtp, phoneNumber: storedPhoneNumber } = useAuth();
  const [resendLoading, setResendLoading] = useState(false);
  const [resendError, setResendError] = useState('');
  const [timer, setTimer] = useState(60);

  const {
    handleSubmit,
    register,
    control,
    setFocus,
    setValue,
    setError,
    clearErrors,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(otpSchema),
    defaultValues: { otp: '' },
  });

  useEffect(() => {
    if (!storedPhoneNumber) {
      navigate('/login');
    }
  }, [storedPhoneNumber, navigate]);

  useEffect(() => {
    if (timer > 0) {
      const interval = setInterval(() => setTimer((prev) => prev - 1), 1000);
      return () => clearInterval(interval);
    }
  }, [timer]);

  const onSubmit = async ({ otp }) => {
    const result = await verifyOtp(otp);
    if (!result.success) {
      // A refused code names the button the person can see, whatever the server wrote.
      const refused = [400, 401, 422].includes(result.status);
      setError('otp', { message: refused ? 'That code is not right. Check your SMS and enter it again. You can also tap "Send code again" when the timer ends.' : result.fieldErrors?.otp || result.error });
      setValue('otp', '');
      setFocus('otp');
    }
  };

  const handleResend = async () => {
    setResendLoading(true);
    setResendError('');
    const result = await resendOtp();
    setResendLoading(false);
    if (result.success) {
      setTimer(60);
      setValue('otp', '');
      clearErrors('otp');
      setFocus('otp');
    } else {
      setResendError(result.fieldErrors?.phone_number || result.error);
    }
  };

  const otpComplete = /^\d{6}$/.test(useWatch({ control, name: 'otp' }));

  return (
    <div className="flex min-h-dvh items-center justify-center bg-background p-4">
      <div className="w-full max-w-md">
        <Card>
          <AuthHeader
            title="Enter the 6-digit code"
            subtitle={`We sent it by SMS to ${storedPhoneNumber || 'your phone'}`}
          />
          <form onSubmit={(event) => void handleSubmit(onSubmit)(event)}>
            <Input
              label="Code"
              type="text"
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={6}
              pattern="[0-9]{6}"
              placeholder="______"
              autoFocus
              required
              disabled={isSubmitting}
              className="h-14 text-center text-2xl tracking-widest"
              error={errors.otp?.message}
              {...register('otp', { setValueAs: (value) => value.trim() })}
            />

            <Button
              type="submit"
              variant="primary"
              size="lg"
              fullWidth
              className="h-12 text-base"
              loading={isSubmitting}
              loadingLabel="Signing in…"
              disabled={!otpComplete || resendLoading}
            >
              Sign in
            </Button>
          </form>

          <div className="mt-6 text-center">
            {timer > 0 ? (
              <p className="text-sm text-muted-foreground">
                Get a new code in <span className="font-semibold font-mono tabular-nums">{timer}s</span>
              </p>
            ) : (
              <Button
                variant="ghost"
                size="sm"
                className="h-12"
                onClick={handleResend}
                loading={resendLoading}
                disabled={isSubmitting}
                loadingLabel="Sending…"
              >
                Send code again
              </Button>
            )}
            {resendError ? <p role="alert" className="mt-2 text-sm text-destructive">{resendError}</p> : null}
          </div>

          <div className="mt-4 text-center">
            <Button
              variant="ghost"
              size="sm"
              className="h-12"
              onClick={() => navigate('/login')}
            >
              Change phone number
            </Button>
          </div>
        </Card>

      </div>
    </div>
  );
};

export default OTPPage;
