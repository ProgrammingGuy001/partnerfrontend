import React from 'react';
import { Link } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import Input from '@components/common/Input';
import Button from '@components/common/Button';
import Card from '@components/common/Card';
import { useAuth } from '@hooks/useAuth';
import { registerSchema } from '@utils/schemas';
import AuthHeader from '@components/auth/AuthHeader';

const RegisterPage = () => {
  const { register: registerUser } = useAuth();

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(registerSchema),
  });

  const onSubmit = async (formData) => {
    const result = await registerUser(formData);
    if (!result.success) {
      const fields = {
        phone_number: 'phoneNumber',
        first_name: 'firstName',
        last_name: 'lastName',
        city: 'city',
        pincode: 'pincode',
      };
      Object.entries(result.fieldErrors || {}).forEach(([field, message]) => {
        if (fields[field]) setError(fields[field], { message });
      });
    }
  };

  return (
    <div className="flex min-h-dvh items-center justify-center bg-background p-4">
      <div className="w-full max-w-md">
        <Card>
          <AuthHeader
            title="Create your account"
            subtitle="Fill 5 boxes. We will then send a code by SMS."
          />
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
            <Input
              label="Mobile number"
              id="phoneNumber"
              type="tel"
              placeholder="10-digit mobile number"
              error={errors.phoneNumber?.message}
              required
              autoFocus
              className="h-12 text-lg"
              maxLength={20}
              autoComplete="tel-national"
              inputMode="numeric"
              {...register('phoneNumber')}
            />

            <div className="grid grid-cols-1 sm:grid-cols-2 sm:gap-4">
              <Input
                label="First name"
                id="firstName"
                type="text"
                placeholder="First name"
                className="h-12 text-lg"
                error={errors.firstName?.message}
                required
                autoComplete="given-name"
                {...register('firstName')}
              />

              <Input
                label="Last name"
                id="lastName"
                type="text"
                placeholder="Last name"
                className="h-12 text-lg"
                error={errors.lastName?.message}
                required
                autoComplete="family-name"
                {...register('lastName')}
              />
            </div>

            <Input
              label="City"
              id="city"
              type="text"
              placeholder="Your city"
                className="h-12 text-lg"
              error={errors.city?.message}
              required
              autoComplete="address-level2"
              {...register('city')}
            />

            <Input
              label="Pincode"
              id="pincode"
              type="text"
              placeholder="6-digit pincode"
                className="h-12 text-lg"
              error={errors.pincode?.message}
              required
              maxLength={6}
              autoComplete="postal-code"
              inputMode="numeric"
              {...register('pincode')}
            />

            <Button
              type="submit"
              variant="primary"
              size="lg"
              fullWidth
              className="h-12 text-base"
              loading={isSubmitting}
              loadingLabel="Creating account…"
            >
              Create account
            </Button>
          </form>

          <div className="mt-6 text-center">
            <p className="text-sm text-muted-foreground">
              Already registered?{' '}
              <Link
                to="/login"
                className="-my-3 inline-block py-3 text-primary font-medium hover:underline"
              >
                Sign in
              </Link>
            </p>
          </div>
        </Card>
      </div>
    </div>
  );
};

export default RegisterPage;
