import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import Button from '@components/common/Button';
import Card from '@components/common/Card';
import StatusBadge from '@components/common/StatusBadge';
import useRequisiteStore from '@/store/requisiteStore';
import SubmitForm from './SubmitForm';
import SuccessPanel from './SuccessPanel';
import { EmptyBlock, PageHeader } from './shared';

const SubmitPage = () => {
  const bucket = useRequisiteStore((s) => s.bucket);
  const [success, setSuccess] = useState(null); // { queued } once submitted

  if (success) return <SuccessPanel queued={success.queued} />;
  if (!bucket.length) {
    return (
      <div className="mx-auto max-w-lg">
        <EmptyBlock title="Nothing to submit" subtitle="Add at least one material before you confirm your order.">
          <Button asChild variant="outline" className="mt-2"><Link to="/requisite">Back to materials</Link></Button>
        </EmptyBlock>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <PageHeader title="Confirm your order" subtitle="Check your order before you send it." back={{ to: '/requisite/bucket', label: 'Back to your list' }} />
      <SubmitForm onSubmitted={setSuccess} />
      <div className="flex items-center justify-between">
        <h2 className="text-xl font-semibold tracking-tight">Items Summary</h2>
        <StatusBadge tone="info">{bucket.length} total</StatusBadge>
      </div>
      {bucket.map((item, i) => (
        <Card key={item.product_name} padding="space-y-2 p-4">
          <p className="text-sm font-semibold">{i + 1}. {item.product_name}</p>
          <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
            <span>Qty: {item.quantity}</span>
            {item.responsible_department ? <StatusBadge tone="info">{item.responsible_department}</StatusBadge> : null}
            {item.component_status ? <StatusBadge>{item.component_status}</StatusBadge> : null}
          </div>
        </Card>
      ))}
    </div>
  );
};

export default SubmitPage;
