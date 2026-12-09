import React from 'react';
import { Link } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import Input from '@components/common/Input';
import Button from '@components/common/Button';
import Card from '@components/common/Card';
import { useAuth } from '@hooks/useAuth';
import { loginSchema } from '@utils/schemas';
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
    <div className="flex min-h-dvh items-center justify-center bg-background p-4">
      <div className="w-full max-w-md">
        <Card>
          <AuthHeader
            title="Enter your phone number"
            subtitle="We will send you a code by SMS."
          />
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-2" noValidate>
            <Input
              label="Mobile number"
              id="phoneNumber"
              type="tel"
              placeholder="10-digit mobile number"
              error={errors.phoneNumber?.message}
              required
              maxLength={20}
              autoComplete="tel-national"
              inputMode="numeric"
              autoFocus
              className="h-12 text-lg"
              {...register('phoneNumber')}
            />

            <Button
              type="submit"
              variant="primary"
              size="lg"
              fullWidth
              loading={isSubmitting}
              loadingLabel="Sending code…"
              className="h-12 text-base"
            >
              Send code
            </Button>
          </form>

          <div className="mt-6 text-center">
            <p className="text-sm text-muted-foreground">
              New here?{' '}
              <Link
                to="/register"
                className="-my-3 inline-block py-3 text-primary font-medium hover:underline"
              >
                Create account
              </Link>
            </p>
          </div>
        </Card>

      </div>
    </div>
  );
};

export default LoginPage;
