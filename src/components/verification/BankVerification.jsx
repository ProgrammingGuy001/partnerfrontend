import React, { useState } from 'react';
import { verificationApi } from '@api/verificationApi';
import { validators } from '@utils/validators';
import { formatters } from '@utils/formatters';
import { useToast } from '@hooks/useToast';
import { CheckCircle2, Lock } from 'lucide-react';
import Card from '@components/common/Card';
import Button from '@components/common/Button';
import { Input } from '@components/ui/input';
import { Label } from '@components/ui/label';
import KYCConsentModal from './KYCConsentModal';
import { getApiErrorMessage, getApiFieldErrors } from '@api/apiErrors';

const BankVerification = ({ onSuccess, isBankVerified, canProceed }) => {
  const toast = useToast();
  const [formData, setFormData] = useState({
    accountNumber: '',
    ifsc: '',
  });
  const [errors, setErrors] = useState({});
  const [loading, setLoading] = useState(false);
  // Account details are only sent once the disclosure has been read and accepted.
  const [consentGiven, setConsentGiven] = useState(false);
  const [showConsent, setShowConsent] = useState(false);

  const handleChange = (e) => {
    const { name, value } = e.target;
    const processedValue = name === 'ifsc' ? formatters.uppercase(value) : value;

    setFormData((prev) => ({ ...prev, [name]: processedValue }));

    if (errors[name]) {
      setErrors((prev) => ({ ...prev, [name]: '' }));
    }
  };

  const validateForm = () => {
    const newErrors = {};

    const accountValidation = validators.accountNumber(formData.accountNumber);
    if (!accountValidation.valid) {
      newErrors.accountNumber = accountValidation.message;
    }

    const ifscValidation = validators.ifsc(formData.ifsc);
    if (!ifscValidation.valid) {
      newErrors.ifsc = ifscValidation.message;
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!validateForm()) return;

    setLoading(true);
    try {
      const status = await verificationApi.verifyBank(
        formData.accountNumber,
        formData.ifsc
      );
      toast.success('Bank details verified successfully!');
      onSuccess(status);
    } catch (err) {
      const fieldErrors = getApiFieldErrors(err);
      setErrors((current) => ({
        ...current,
        ...(fieldErrors.account_number ? { accountNumber: fieldErrors.account_number } : {}),
        ...(fieldErrors.ifsc ? { ifsc: fieldErrors.ifsc } : {}),
      }));
      const message = getApiErrorMessage(err);
      toast.error(message);
    } finally {
      setLoading(false);
    }
  };

  if (!canProceed) {
    return (
      <Card padding="p-6">
        <div className="pt-8 pb-8 text-center flex flex-col items-center">
          <div className="h-16 w-16 rounded-full bg-secondary flex items-center justify-center mb-4">
            <Lock className="h-8 w-8 text-muted-foreground" />
          </div>
          <h3 className="text-xl font-semibold text-foreground mb-2">Previous Step Required</h3>
          <p className="text-muted-foreground border border-transparent">
            Please verify your PAN first to unlock bank verification.
          </p>
        </div>
      </Card>
    );
  }

  if (isBankVerified) {
    return (
      <Card padding="p-6">
        <div className="pt-8 pb-8 text-center flex flex-col items-center">
          <CheckCircle2 className="mx-auto mb-4 h-16 w-16 text-success" />
          <h3 className="text-xl font-semibold text-foreground mb-2">Bank Details Verified</h3>
          <p className="text-muted-foreground">Your bank information has been securely saved.</p>
        </div>
      </Card>
    );
  }

  return (
    <Card title="Your bank account" padding="p-6">
      <KYCConsentModal
        open={showConsent}
        type="bank"
        onAccept={() => {
          setConsentGiven(true);
          setShowConsent(false);
        }}
        onDecline={() => setShowConsent(false)}
      />
      <p className="mb-6 text-base text-muted-foreground">Add your bank account details to receive payments. Your information is securely encrypted.</p>
        <div>
        <form onSubmit={handleSubmit} className="space-y-6">
          <div className="space-y-4">
            <div className="space-y-2">
              <Label className="text-base" htmlFor="accountNumber">Your bank account number</Label>
              <Input
                id="accountNumber"
                name="accountNumber"
                type="text"
                inputMode="numeric"
                autoComplete="off"
                placeholder="Enter your account number"
                value={formData.accountNumber}
                onChange={handleChange}
                required
                className={`h-12 text-base md:text-base ${errors.accountNumber ? 'border-destructive focus-visible:ring-destructive' : ''}`}
              />
              {errors.accountNumber && <p className="text-base text-destructive mt-1">{errors.accountNumber}</p>}
              {!errors.accountNumber && <p className="text-base text-muted-foreground mt-1">The 9 to 18 digit number on your passbook or cheque book.</p>}
            </div>

            <div className="space-y-2">
              <Label className="text-base" htmlFor="ifsc">Your bank's branch code (IFSC)</Label>
              <Input
                id="ifsc"
                name="ifsc"
                type="text"
                placeholder="ABCD0123456"
                value={formData.ifsc}
                onChange={handleChange}
                maxLength={11}
                autoCapitalize="characters"
                autoCorrect="off"
                spellCheck={false}
                required
                className={`h-12 text-base md:text-base ${errors.ifsc ? 'border-destructive focus-visible:ring-destructive' : ''}`}
              />
              {errors.ifsc && <p className="text-base text-destructive mt-1">{errors.ifsc}</p>}
              {!errors.ifsc && <p className="text-base text-muted-foreground mt-1">The 11 letters and numbers on your passbook, like ABCD0123456.</p>}
            </div>
          </div>

          <div className="bg-primary/10 border border-primary/20 rounded-lg p-3">
            <p className="text-base text-primary font-medium">
              Capital letters are filled in for you.
            </p>
          </div>

          {consentGiven ? (
            <Button
              type="submit"
              fullWidth
              size="lg"
              disabled={loading}
            >
              {loading ? "Checking…" : "Check bank account"}
            </Button>
          ) : (
            <Button
              type="button"
              fullWidth
              size="lg"
              onClick={() => setShowConsent(true)}
            >
              Continue
            </Button>
          )}
        </form>
      </div>
    </Card>
  );
};

export default BankVerification;
