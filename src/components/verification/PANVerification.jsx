import React, { useState } from 'react';
import { verificationApi } from '@api/verificationApi';
import { validators } from '@utils/validators';
import { formatters } from '@utils/formatters';
import { useToast } from '@hooks/useToast';
import { CheckCircle2 } from 'lucide-react';
import Card from '@components/common/Card';
import Button from '@components/common/Button';
import { Input } from '@components/ui/input';
import { Label } from '@components/ui/label';
import KYCConsentModal from './KYCConsentModal';
import { getApiErrorMessage, getApiFieldErrors } from '@api/apiErrors';

const PANVerification = ({ onSuccess, isPanVerified }) => {
  const toast = useToast();
  const [pan, setPan] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  // The PAN is only sent once the disclosure has been read and accepted.
  const [consentGiven, setConsentGiven] = useState(false);
  const [showConsent, setShowConsent] = useState(false);

  const handleChange = (e) => {
    const value = formatters.uppercase(e.target.value);
    setPan(value);
    if (error) setError('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    const validation = validators.pan(pan);
    if (!validation.valid) {
      setError(validation.message);
      return;
    }

    setLoading(true);
    try {
      const status = await verificationApi.verifyPan(pan);
      toast.success('PAN verified successfully!');
      onSuccess(status);
    } catch (err) {
      const message = getApiFieldErrors(err).pan || getApiErrorMessage(err);
      setError(message);
      toast.error(message);
    } finally {
      setLoading(false);
    }
  };

  if (isPanVerified) {
    return (
      <Card padding="p-6">
        <div className="pt-8 pb-8 text-center">
          <CheckCircle2 className="mx-auto mb-4 h-16 w-16 text-success" />
          <h3 className="text-xl font-semibold text-foreground mb-2">PAN Verified Successfully</h3>
          <p className="text-muted-foreground">Your PAN has been verified. Proceed to the next step.</p>
        </div>
      </Card>
    );
  }

  return (
    <Card title="Your PAN card" padding="p-6">
      <KYCConsentModal
        open={showConsent}
        type="pan"
        onAccept={() => {
          setConsentGiven(true);
          setShowConsent(false);
        }}
        onDecline={() => setShowConsent(false)}
      />
      <p className="mb-6 text-base text-muted-foreground">Please enter your PAN number to verify your identity. Make sure it matches your official documents.</p>
        <div>
        <form onSubmit={handleSubmit} className="space-y-6">
          <div className="space-y-2">
            <Label className="text-base" htmlFor="pan">Your PAN card number</Label>
            <Input
              id="pan"
              name="pan"
              type="text"
              placeholder="ABCDE1234F"
              value={pan}
              onChange={handleChange}
              maxLength={10}
              autoCapitalize="characters"
              autoCorrect="off"
              spellCheck={false}
              required
              className={`h-12 text-base md:text-base ${error ? 'border-destructive focus-visible:ring-destructive' : ''}`}
            />
            {error && <p className="text-base text-destructive mt-1">{error}</p>}
            {!error && <p className="text-base text-muted-foreground mt-1">Enter the 10 letters and numbers on your PAN card, like ABCDE1234F.</p>}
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
              disabled={loading || pan.length !== 10}
            >
              {loading ? "Checking…" : "Check PAN card"}
            </Button>
          ) : (
            <Button
              type="button"
              fullWidth
              size="lg"
              disabled={pan.length !== 10}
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

export default PANVerification;
