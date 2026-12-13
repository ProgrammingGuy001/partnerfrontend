import React, { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import Button from '@components/common/Button';
import Card from '@components/common/Card';
import StatusBadge from '@components/common/StatusBadge';
import { Input } from '@components/ui/input';
import { Skeleton } from '@components/ui/skeleton';
import { bomAPI } from '@api/bomApi';
import { add as queueEntry, isNetworkFailure } from '@utils/outbox';
import { getApiErrorMessage, getApiFieldErrors } from '@api/apiErrors';
import useRequisiteStore from '@/store/requisiteStore';
import { Field, Notice } from './shared';
import { addressOf, formatOrderState } from './helpers';

const Detail = ({ label, value }) => (
  <div>
    <p className="text-xs font-medium uppercase text-muted-foreground">{label}</p>
    <p className="text-sm font-semibold">{value || 'N/A'}</p>
  </div>
);

// Project context plus the fields that turn a bucket into a submitted requisite.
// SO details are re-fetched from Odoo before submitting.
const SubmitForm = ({ onSubmitted }) => {
  const { bucket, salesOrder, cabinetPosition, soDetails, setSODetails, clearBucket } = useRequisiteStore();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});
  const [expectedDelivery, setExpectedDelivery] = useState('');
  const [doNumber, setDoNumber] = useState('');

  const lookup = useQuery({
    queryKey: ['requisite-so', salesOrder],
    queryFn: () => bomAPI.lookupSO(salesOrder),
    enabled: Boolean(salesOrder),
    staleTime: 0,
  });
  useEffect(() => {
    if (lookup.data) setSODetails(lookup.data);
  }, [lookup.data, setSODetails]);

  const submit = async () => {
    if (!bucket.length) return setError('Bucket is empty. Please add items before submitting.');
    if (!salesOrder || !cabinetPosition) return setError('Sales order and cabinet position are required.');
    setLoading(true);
    setError('');
    setFieldErrors({});
    const body = {
      sales_order: salesOrder,
      cabinet_position: cabinetPosition,
      expected_delivery: expectedDelivery || null,
      do_number: doNumber.trim() || null,
      items: bucket,
    };
    // No signal: keep the request on the phone; it is sent (and checked by the server) later.
    const queue = async () => {
      await queueEntry({ kind: 'requisite', body });
      clearBucket();
      onSubmitted({ queued: true });
    };
    try {
      const { data: details, error: lookupError } = await lookup.refetch();
      // Offline, the SO details already on screen are enough to save the request for later.
      if (!details && isNetworkFailure(lookupError) && soDetails) return await queue();
      if (!details) {
        setError('Sales order details must be fetched from Odoo before submitting the site requisite.');
        return;
      }
      try {
        await bomAPI.submitRequisite(body);
      } catch (err) {
        if (isNetworkFailure(err)) return await queue();
        throw err;
      }
      clearBucket();
      onSubmitted({ queued: false });
    } catch (err) {
      setError(getApiErrorMessage(err));
      setFieldErrors(getApiFieldErrors(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-4">
      {error ? <Notice>{error}</Notice> : null}

      <Card title="Project context" padding="space-y-5 p-4">
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-3">
            <p className="text-sm text-muted-foreground">Sales-order details from Odoo, refreshed before submission.</p>
            {soDetails && !lookup.isError ? <StatusBadge tone="success">Synced</StatusBadge> : null}
          </div>
          {lookup.isError ? (
            <Notice tone="warning" title="SO details not available yet" onRetry={() => lookup.refetch()} retrying={lookup.isFetching}>
              {getApiErrorMessage(lookup.error)}
            </Notice>
          ) : soDetails ? (
            <div className="grid gap-3 sm:grid-cols-2">
              <Detail label="Customer" value={soDetails.customer_name} />
              <Detail label="Project" value={soDetails.project_name} />
              <Detail label="SO POC" value={soDetails.client_order_ref} />
              <Detail label="Order status" value={formatOrderState(soDetails.order_state)} />
              <Detail label="Delivery address" value={addressOf(soDetails)} />
            </div>
          ) : (
            <div className="space-y-2" aria-busy="true">
              <Skeleton className="h-5 w-1/2" />
              <Skeleton className="h-5 w-3/4" />
              <Skeleton className="h-5 w-2/3" />
            </div>
          )}
        </div>

        <div className="space-y-4">
          <Field label="Sales order" error={fieldErrors.sales_order}>
            <Input value={salesOrder} readOnly />
          </Field>
          <Field label="Cabinet position" error={fieldErrors.cabinet_position}>
            <Input value={cabinetPosition} readOnly />
          </Field>
          <Field label="Expected delivery (optional)" error={fieldErrors.expected_delivery}>
            <Input type="date" value={expectedDelivery} onChange={(e) => setExpectedDelivery(e.target.value)} />
          </Field>
          <Field label="DO number (optional)" error={fieldErrors.do_number}>
            <Input value={doNumber} maxLength={255} placeholder="Delivery order number" onChange={(e) => setDoNumber(e.target.value)} />
          </Field>
        </div>

        <Button fullWidth className="h-12" loading={loading} loadingLabel="Submitting…" disabled={!bucket.length || !soDetails} onClick={submit}>
          Confirm &amp; Submit
        </Button>
      </Card>
    </div>
  );
};

export default SubmitForm;
