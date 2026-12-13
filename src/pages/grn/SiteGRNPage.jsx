import React, { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Check, ChevronLeft, ChevronRight, PackageOpen } from 'lucide-react';
import Button from '@components/common/Button';
import Card from '@components/common/Card';
import Modal from '@components/common/Modal';
import StatusBadge from '@components/common/StatusBadge';
import { Skeleton } from '@components/ui/skeleton';
import { grnApi } from '../../api/grnApi';
import { getApiErrorMessage } from '../../api/apiErrors';
import { add as queueEntry, isNetworkFailure } from '@utils/outbox';
import { useOutbox } from '@hooks/useOutbox';

const KEY = ['grn', 'assigned'];

const Message = ({ tone = 'destructive', children }) => (
  <p role="alert" className={`rounded-lg border p-3 text-base ${tone === 'destructive' ? 'border-destructive/30 bg-destructive/10 text-destructive' : 'border-warning/30 bg-warning/10 text-warning'}`}>{children}</p>
);

const receivedMapFor = (grn) => Object.fromEntries((grn.packages || []).map((p) => [p.id, p.is_received]));

// Keyed by grn.id so ticks reset when another GRN is opened.
const GrnDetail = ({ grn, refreshError, onSubmitted }) => {
  const [received, setReceived] = useState(() => receivedMapFor(grn));
  const [confirming, setConfirming] = useState(false);
  const submitted = grn.status === 'submitted';
  const packages = grn.packages || [];
  const missing = packages.filter((p) => !received[p.id]).length;
  const done = packages.length - missing;

  const outbox = useOutbox('grn');
  // Saved on this phone, waiting for signal: locked like a submitted GRN so it is not sent twice.
  const queued = outbox.entries.some((entry) => entry.grnId === grn.id);
  const refused = outbox.lastRejected.length > 0;
  const locked = submitted || queued;

  const submit = useMutation({
    mutationFn: async () => {
      const ticks = packages.map((p) => ({ package_id: p.id, is_received: received[p.id] ?? false }));
      try {
        return await grnApi.submit(grn.id, ticks);
      } catch (err) {
        if (!isNetworkFailure(err)) throw err;
        await queueEntry({ kind: 'grn', grnId: grn.id, packages: ticks });
        return null; // queued, not submitted
      }
    },
    onSuccess: (updated) => { setConfirming(false); if (updated) onSubmitted(updated); },
    onError: () => setConfirming(false),
  });

  const [flushing, setFlushing] = useState(false);
  const sendNow = async () => {
    setFlushing(true);
    try { await outbox.flush(); } finally { setFlushing(false); }
  };

  const subtitle = grn.odoo_picking_name && grn.odoo_picking_name !== grn.source_document
    ? `${grn.source_document} · ${grn.odoo_picking_name}`
    : grn.source_document;

  return (
    <>
      <Card title="Site GRN" headerRight={<StatusBadge tone={submitted ? (grn.has_missing ? 'danger' : 'success') : 'warning'}>{submitted ? 'Submitted' : 'Pending'}</StatusBadge>} padding="p-5">
        <div className="space-y-4">
          <p className="text-base text-muted-foreground">{subtitle}</p>
          {submitted && (
            <Message tone={grn.has_missing ? 'destructive' : 'warning'}>
              {grn.has_missing ? 'Submitted with missing packages' : 'All packages received'}
              {grn.submitted_at ? ` (${new Date(grn.submitted_at).toLocaleString()})` : ''}
            </Message>
          )}
          {grn.odoo_sync_error && <Message>Odoo sync failed. {grn.odoo_sync_error}</Message>}
          {refreshError && <Message tone="warning">Showing saved GRN details. {refreshError}</Message>}
          {submit.isError && <Message>GRN not submitted. {getApiErrorMessage(submit.error)}</Message>}
          {queued && !submitted && (
            <div className="space-y-3">
              <Message tone="warning">This GRN is saved on this phone. It will be sent when the internet is back.</Message>
              <Button variant="outline" fullWidth loading={flushing} loadingLabel="Sending…" onClick={sendNow}>Send now</Button>
            </div>
          )}
          {refused && (
            <div className="space-y-3">
              <Message><span>A saved GRN was refused and removed.</span> <span>{outbox.lastRejected.map((item) => item.message).join(' ')}</span></Message>
              <Button variant="outline" fullWidth onClick={outbox.dismissRejected}>Dismiss</Button>
            </div>
          )}

          <div>
            <div className="mb-2 flex items-center justify-between text-sm font-semibold">
              <span>Packages</span>
              <span className="text-muted-foreground">{done} / {packages.length} received</span>
            </div>
            <div className="h-2 overflow-hidden rounded-full bg-muted">
              <div className="h-full bg-success" style={{ width: `${packages.length ? (done / packages.length) * 100 : 0}%` }} />
            </div>
          </div>

          {packages.length === 0 && <p className="text-base text-muted-foreground">This GRN has no packages.</p>}
          <div className="space-y-2">
            {packages.map((pkg) => {
              const on = received[pkg.id] ?? false;
              return (
                <Button
                  key={pkg.id}
                  variant="outline"
                  fullWidth
                  role="checkbox"
                  aria-checked={on}
                  disabled={locked}
                  onClick={() => setReceived((prev) => ({ ...prev, [pkg.id]: !prev[pkg.id] }))}
                  className={`h-auto min-h-11 justify-start gap-3 py-3 text-left disabled:opacity-100 ${on ? 'border-success bg-success/10 text-success' : ''}`}
                >
                  <span className={`flex size-6 shrink-0 items-center justify-center rounded-full border-2 ${on ? 'border-success bg-success text-background' : 'border-border'}`}>
                    {on && <Check className="size-4" aria-hidden="true" />}
                  </span>
                  <span className="flex-1 whitespace-normal">{pkg.package_name}</span>
                </Button>
              );
            })}
          </div>

          {!locked && packages.length > 0 && (
            <Button fullWidth size="lg" onClick={() => setConfirming(true)}>Submit GRN</Button>
          )}
        </div>
      </Card>

      <Modal isOpen={confirming} onClose={() => setConfirming(false)} title={missing > 0 ? 'Missing Packages' : 'Submit GRN'} size="sm">
        <p className="text-base text-muted-foreground">
          {missing > 0
            ? missing === 1
              ? '1 package not marked as received. Submitting will alert your supervisor. Submit anyway?'
              : `${missing} packages not marked as received. Submitting will alert your supervisor. Submit anyway?`
            : 'All packages marked as received. Submit now?'}
        </p>
        <div className="mt-4 flex gap-3">
          <Button variant="outline" className="flex-1" onClick={() => setConfirming(false)} disabled={submit.isPending}>Go Back</Button>
          <Button variant={missing > 0 ? 'danger' : 'primary'} className="flex-1" loading={submit.isPending} loadingLabel="Submitting…" onClick={() => submit.mutate()}>
            {missing > 0 ? 'Submit Anyway' : 'Submit'}
          </Button>
        </div>
      </Modal>
    </>
  );
};

const SiteGRNPage = () => {
  const queryClient = useQueryClient();
  const [params] = useSearchParams();
  const [pickedId, setPickedId] = useState(null);
  const { data: grns = [], isLoading, isError, error, refetch, isFetching } = useQuery({ queryKey: KEY, queryFn: grnApi.getAssigned });

  const requested = Number(params.get('job'));
  const fromJob = Number.isInteger(requested) && requested > 0 ? grns.find((g) => g.job_id === requested) : null;
  const selectedId = pickedId ?? fromJob?.id ?? (grns.length === 1 ? grns[0].id : null);
  const grn = grns.find((g) => g.id === selectedId) || null;

  const onSubmitted = (updated) => {
    queryClient.setQueryData(KEY, (prev = []) => prev.map((g) => (g.id === updated.id ? updated : g)));
    setPickedId(updated.id);
  };

  let body;
  if (isLoading) {
    body = (
      <div className="space-y-3" aria-busy="true" aria-label="Loading GRN">
        <Skeleton className="h-12 w-full" />
        <Skeleton className="h-12 w-full" />
        <Skeleton className="h-12 w-full" />
      </div>
    );
  } else if (isError && grns.length === 0) {
    // Backend answers 404 when nothing is assigned.
    const notAssigned = error?.status === 404 || error?.response?.status === 404;
    body = notAssigned ? (
      <div className="space-y-3 text-center">
        <PackageOpen className="mx-auto size-10 text-muted-foreground" aria-hidden="true" />
        <p className="text-lg font-semibold">No GRN available</p>
        <p className="text-base text-muted-foreground">No pending GRN is assigned to you.</p>
      </div>
    ) : (
      <div className="space-y-3">
        <Message>Couldn't load GRNs. {getApiErrorMessage(error)}</Message>
        <Button variant="outline" fullWidth loading={isFetching} onClick={() => refetch()}>Try again</Button>
      </div>
    );
  } else if (grns.length === 0) {
    body = (
      <div className="space-y-3 text-center">
        <PackageOpen className="mx-auto size-10 text-muted-foreground" aria-hidden="true" />
        <p className="text-lg font-semibold">No GRN available</p>
        <p className="text-base text-muted-foreground">No pending GRN is assigned to you.</p>
      </div>
    );
  } else if (!grn) {
    body = (
      <div className="space-y-2">
        {isError && <Message tone="warning">Showing saved GRN details. {getApiErrorMessage(error)}</Message>}
        {grns.map((item) => (
          <Button key={item.id} variant="outline" fullWidth onClick={() => setPickedId(item.id)} className="h-auto min-h-11 justify-between gap-3 py-3 text-left">
            <span className="min-w-0 flex-1">
              <span className="block truncate font-semibold">{item.odoo_picking_name || item.source_document}</span>
              <span className="block truncate text-sm text-muted-foreground">
                {`${item.source_document} · Packages: ${(item.packages || []).length}`}
              </span>
            </span>
            <ChevronRight className="size-5 shrink-0" aria-hidden="true" />
          </Button>
        ))}
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-xl space-y-4">
      {grn && grns.length > 1 && (
        <Button variant="ghost" onClick={() => setPickedId(null)}><ChevronLeft className="size-4" aria-hidden="true" />All GRNs</Button>
      )}
      {grn && !isLoading ? (
        <GrnDetail key={grn.id} grn={grn} refreshError={isError ? getApiErrorMessage(error) : ''} onSubmitted={onSubmitted} />
      ) : (
        <Card title="Materials received" padding="p-5">{body}</Card>
      )}
    </div>
  );
};

export default SiteGRNPage;
