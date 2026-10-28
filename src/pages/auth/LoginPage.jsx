import React from 'react';
import { Link } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import Input from '@components/common/Input';
import Button from '@components/common/Button';
import Card from '@components/common/Card';
import { useAuth } from '@hooks/useAuth';
import { loginSchema } from '@utils/schemas';
import { Smartphone } from 'lucide-react';
import AuthHeader from '@components/auth/AuthHeader';

const LoginPage = () => {
  const { login, phoneNumber } = useAuth();

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(loginSchema),
    defaultValues: { phoneNumber: phoneNumber || '' },
  });

  const onSubmit = async ({ phoneNumber }) => {
    const result = await login(phoneNumber);
    if (!result.success) {
      setError('phoneNumber', { message: result.fieldErrors?.phone_number || result.error });
    }
  };

  return (
    <div className="auth-page">
      <div className="auth-container">
        <Card className="auth-card">
          <AuthHeader
            title="Welcome Back"
            subtitle="Please login to continue"
          />
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-2" noValidate>
            <Input
              label="Phone Number"
              id="phoneNumber"
              type="tel"
              placeholder="Enter your phone number"
              error={errors.phoneNumber?.message}
              helperText="Enter your mobile number, with or without +91"
              required
              maxLength={20}
              autoComplete="tel-national"
              inputMode="numeric"
              leftIcon={<Smartphone size={20} />}
              {...register('phoneNumber')}
            />

            <Button
              type="submit"
              variant="primary"
              size="lg"
              fullWidth
              loading={isSubmitting}
              loadingLabel="Sending OTP…"
            >
              Send OTP
            </Button>
          </form>

          <div className="mt-6 text-center">
            <p className="text-sm text-muted-foreground">
              Don't have an account?{' '}
              <Link
                to="/register"
                className="text-primary font-medium hover:underline"
              >
                Register here
              </Link>
            </p>
          </div>
        </Card>

        <div className="mt-4 text-center">
          <p className="mt-1 text-xs text-muted-foreground">
            By continuing, you agree to our Terms of Service and Privacy Policy
          </p>
        </div>
      </div>
    </div>
  );
};

export default LoginPage;
