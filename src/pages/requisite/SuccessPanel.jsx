import React from 'react';
import { useNavigate } from 'react-router-dom';
import Button from '@components/common/Button';
import Card from '@components/common/Card';

// Shown after a requisite is created, or saved on the phone to send when back online.
// The bucket is already cleared by the submit form.
const SuccessPanel = ({ queued = false }) => {
  const navigate = useNavigate();
  return (
    <Card className="mx-auto max-w-lg" padding="space-y-4 p-8 text-center">
      <h1 className="text-2xl font-semibold tracking-tight">{queued ? 'Saved on this phone' : 'Submitted!'}</h1>
      <p className="text-base text-muted-foreground">
        {queued
          ? 'Your material request is saved on this phone. It will be sent when the internet is back, then it shows in history.'
          : 'Your site requisite request has been successfully created and saved to history.'}
      </p>
      <div className="space-y-3">
        <Button fullWidth className="h-12" onClick={() => navigate('/requisite/history')}>View Requisite History</Button>
        <Button fullWidth variant="ghost" className="h-12" onClick={() => navigate('/requisite')}>Create New Request</Button>
      </div>
    </Card>
  );
};

export default SuccessPanel;
