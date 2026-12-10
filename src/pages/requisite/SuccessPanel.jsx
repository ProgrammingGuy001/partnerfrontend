import React from 'react';
import { useNavigate } from 'react-router-dom';
import Button from '@components/common/Button';
import Card from '@components/common/Card';

// Shown after a requisite is created. The bucket is already cleared by the submit form.
const SuccessPanel = () => {
  const navigate = useNavigate();
  return (
    <Card className="mx-auto max-w-lg" padding="space-y-4 p-8 text-center">
      <h1 className="text-2xl font-semibold tracking-tight">Submitted!</h1>
      <p className="text-base text-muted-foreground">Your site requisite request has been successfully created and saved to history.</p>
      <div className="space-y-3">
        <Button fullWidth className="h-12" onClick={() => navigate('/requisite/history')}>View Requisite History</Button>
        <Button fullWidth variant="ghost" className="h-12" onClick={() => navigate('/requisite')}>Create New Request</Button>
      </div>
    </Card>
  );
};

export default SuccessPanel;
