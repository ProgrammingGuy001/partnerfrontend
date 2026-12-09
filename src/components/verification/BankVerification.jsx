import React, { useState } from 'react';
import { verificationApi } from '@api/verificationApi';
import { validators } from '@utils/validators';
import { formatters } from '@utils/formatters';
import { useToast } from '@hooks/useToast';
import { CheckCircle2, Lock } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@components/ui/card';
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
      <Card className="border-border/80 opacity-80 bg-secondary/10">
        <CardContent className="pt-8 pb-8 text-center flex flex-col items-center">
          <div className="h-16 w-16 rounded-full bg-secondary flex items-center justify-center mb-4">
            <Lock className="h-8 w-8 text-muted-foreground" />
          </div>
          <h3 className="text-xl font-semibold text-foreground mb-2">Previous Step Required</h3>
          <p className="text-muted-foreground border border-transparent">
            Please verify your PAN first to unlock bank verification.
          </p>
        </CardContent>
      </Card>
    );
  }

  if (isBankVerified) {
    return (
      <Card className="border-border/80">
        <CardContent className="pt-8 pb-8 text-center flex flex-col items-center">
          <CheckCircle2 className="mx-auto mb-4 h-16 w-16 text-success" />
          <h3 className="text-xl font-semibold text-foreground mb-2">Bank Details Verified</h3>
          <p className="text-muted-foreground">Your bank information has been securely saved.</p>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="border-border/80 transition-all">
      <KYCConsentModal
        open={showConsent}
        type="bank"
        onAccept={() => {
          setConsentGiven(true);
          setShowConsent(false);
        }}
        onDecline={() => setShowConsent(false)}
      />
      <CardHeader>
        <CardTitle className="text-xl">Bank Details Verification</CardTitle>
        <CardDescription>
          Add your bank account details to receive payments. Your information is securely encrypted.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-6">
          <div className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="accountNumber">Account Number</Label>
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
                className={errors.accountNumber ? 'border-destructive focus-visible:ring-destructive' : ''}
              />
              {errors.accountNumber && <p className="text-xs text-destructive mt-1">{errors.accountNumber}</p>}
              {!errors.accountNumber && <p className="text-xs text-muted-foreground mt-1">9-18 digit account number</p>}
            </div>

            <div className="space-y-2">
              <Label htmlFor="ifsc">IFSC Code</Label>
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
                className={errors.ifsc ? 'border-destructive focus-visible:ring-destructive' : ''}
              />
              {errors.ifsc && <p className="text-xs text-destructive mt-1">{errors.ifsc}</p>}
              {!errors.ifsc && <p className="text-xs text-muted-foreground mt-1">11-character IFSC code (e.g., ABCD0123456)</p>}
            </div>
          </div>

          <div className="bg-primary/10 border border-primary/20 rounded-lg p-3">
            <p className="text-xs text-primary font-medium">
              Note: IFSC code will be automatically converted to uppercase format.
            </p>
          </div>

          {consentGiven ? (
            <Button
              type="submit"
              fullWidth
              size="lg"
              disabled={loading}
            >
              {loading ? "Verifying..." : "Verify Bank Details"}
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
      </CardContent>
    </Card>
  );
};

export default BankVerification;
