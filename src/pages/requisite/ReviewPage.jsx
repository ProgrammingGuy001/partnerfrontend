import React, { useState } from 'react';
import { Navigate } from 'react-router-dom';
import StatusBadge from '@components/common/StatusBadge';
import useRequisiteStore from '@/store/requisiteStore';
import BucketItemCard from './BucketItemCard';
import SubmitForm from './SubmitForm';
import SuccessPanel from './SuccessPanel';
import { PageHeader } from './shared';

// Bucket editing and submit in one pass.
const ReviewPage = () => {
  const bucket = useRequisiteStore((s) => s.bucket);
  const [success, setSuccess] = useState(false);

  if (success) return <SuccessPanel />;
  if (!bucket.length) return <Navigate to="/requisite" replace />;

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <PageHeader title="Review Site Requisite" subtitle="Complete each component and submit the request." back={{ to: '/requisite', label: 'Back to component selection' }} />
      <div className="flex items-center justify-between">
        <h2 className="text-xl font-semibold tracking-tight">Components</h2>
        <StatusBadge tone="info">{bucket.length} total</StatusBadge>
      </div>
      <div className="space-y-4">
        {bucket.map((item, i) => <BucketItemCard key={item.product_name} item={item} index={i} />)}
      </div>
      <SubmitForm onSubmitted={() => setSuccess(true)} />
    </div>
  );
};

export default ReviewPage;
