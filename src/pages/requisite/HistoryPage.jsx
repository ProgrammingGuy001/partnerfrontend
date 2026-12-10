import React, { useMemo, useState } from 'react';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { ChevronDown, ChevronUp, Download } from 'lucide-react';
import Button from '@components/common/Button';
import Card from '@components/common/Card';
import StatusBadge from '@components/common/StatusBadge';
import { Input } from '@components/ui/input';
import { Skeleton } from '@components/ui/skeleton';
import { bomAPI } from '@api/bomApi';
import { getApiErrorMessage } from '@api/apiErrors';
import { useToast } from '@hooks/useToast';
import { formatters } from '@utils/formatters';
import { useOutbox } from '@hooks/useOutbox';
import { EmptyBlock, Notice, PageHeader } from './shared';

const PAGE = 100;
const FILTERS = [
  { value: 'all', label: 'All' },
  { value: 'pending', label: 'Pending' },
  { value: 'completed', label: 'Completed' },
];

const roName = (item) => item.odoo_repair_order_name || item.repair_reference || item.sales_order;

const HistoryRow = ({ item, busy, onAction }) => {
  const [open, setOpen] = useState(false);
  const name = roName(item);
  const done = item.status === 'completed';
  const details = [
    ['Customer', item.customer_name],
    ['Project', item.project_name],
    ['Cabinet', item.cabinet_position],
    ['SO POC', item.so_poc],
    ['SO Status', item.so_status],
    ['Expected Delivery', formatters.date(item.expected_delivery)],
    ['DO Number', item.do_number],
    ['Repair Status', item.odoo_repair_order_state],
    ['Closed', formatters.dateTime(item.closed_date)],
    ['Delivery Address', item.delivery_address],
  ];
  return (
    <Card padding="space-y-3 p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 space-y-0.5">
          <p className="text-base font-semibold">{name}</p>
          {name !== item.sales_order ? <p className="text-sm text-muted-foreground">SO: {item.sales_order}</p> : null}
          <p className="text-sm text-muted-foreground">POC: {item.sr_poc || 'N/A'} · Items: {item.site_requisites?.length || 0}</p>
          <p className="text-sm text-muted-foreground">Added: {formatters.dateTime(item.created_date) || 'N/A'}</p>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <Button variant="outline" size="sm" disabled={busy === 'download'} aria-label={`Download repair order for ${name}`} onClick={() => onAction('download', () => bomAPI.downloadRepairOrder(item.id, item.sales_order))}>
            <Download aria-hidden="true" />RO
          </Button>
          <Button variant="ghost" size="icon-sm" aria-expanded={open} aria-label={open ? `Collapse requisite ${name}` : `Expand requisite ${name}`} onClick={() => setOpen(!open)}>
            {open ? <ChevronUp /> : <ChevronDown />}
          </Button>
        </div>
      </div>

      <div className="flex items-center gap-2 text-sm">
        <span className="font-medium text-muted-foreground">Status</span>
        <StatusBadge tone={done ? 'success' : 'warning'}>{item.status}</StatusBadge>
      </div>

      <div className="space-y-2 rounded-md border p-3">
        <p className="text-xs font-medium uppercase text-muted-foreground">Odoo sync</p>
        <p className={`text-sm font-semibold ${item.odoo_sync_status === 'failed' ? 'text-destructive' : ''}`}>{item.odoo_sync_status}</p>
        {item.odoo_sync_error ? <p className="text-sm text-destructive">{item.odoo_sync_error}</p> : null}
        <div className="flex flex-wrap gap-2">
          {item.odoo_sync_status === 'failed' ? (
            <Button variant="outline" size="sm" disabled={Boolean(busy)} onClick={() => onAction('sync', () => bomAPI.retrySync(item.id), 'Odoo sync retried')}>Try sync again</Button>
          ) : null}
          <Button variant="outline" size="sm" disabled={Boolean(busy)} onClick={() => onAction('status', () => bomAPI.updateStatus(item.id, done ? 'pending' : 'completed'), done ? 'Requisite reopened' : 'Requisite completed')}>
            {done ? 'Reopen' : 'Mark completed'}
          </Button>
        </div>
      </div>

      {open ? (
        <div className="space-y-3 border-t pt-3">
          <dl className="grid gap-2 sm:grid-cols-2">
            {details.map(([label, value]) => (
              <div key={label} className="rounded-md border p-3">
                <dt className="text-xs font-medium uppercase text-muted-foreground">{label}</dt>
                <dd className="mt-1 text-sm font-semibold">{value || 'N/A'}</dd>
              </div>
            ))}
          </dl>
          <h3 className="text-sm font-semibold uppercase text-muted-foreground">Requisite Items</h3>
          {item.site_requisites?.length ? item.site_requisites.map((req, i) => (
            <div key={req.id || `${req.product_name}-${i}`} className="space-y-1 rounded-md border p-3">
              <p className="text-sm font-semibold">{i + 1}. {req.product_name}</p>
              <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
                <span>Qty: {req.quantity}</span>
                {req.responsible_department ? <StatusBadge tone="info">{req.responsible_department}</StatusBadge> : null}
                {req.component_status ? <StatusBadge>{req.component_status}</StatusBadge> : null}
              </div>
              <p className="text-sm text-muted-foreground">Issue: {req.issue_description || 'N/A'}</p>
            </div>
          )) : <p className="py-2 text-center text-sm text-muted-foreground">No line items found.</p>}
        </div>
      ) : null}
    </Card>
  );
};

const HistoryPage = () => {
  const toast = useToast();
  const [limit, setLimit] = useState(PAGE);
  const [term, setTerm] = useState('');
  const [status, setStatus] = useState('all');
  const [busy, setBusy] = useState({}); // { [id]: action in flight }
  const outbox = useOutbox('requisite');
  const [flushing, setFlushing] = useState(false);

  const { data: history = [], isLoading, isFetching, error, refetch } = useQuery({
    queryKey: ['requisite-history', limit],
    queryFn: () => bomAPI.getHistory(limit, 0),
    placeholderData: keepPreviousData,
  });

  const onAction = async (id, kind, run, success) => {
    setBusy((b) => ({ ...b, [id]: kind }));
    try {
      await run();
      if (kind !== 'download') await refetch();
      if (success) toast.success(success);
    } catch (err) {
      toast.error(getApiErrorMessage(err));
    } finally {
      setBusy((b) => ({ ...b, [id]: undefined }));
    }
  };

  const filtered = useMemo(() => {
    const q = term.trim().toLowerCase();
    return history.filter((item) => (
      (status === 'all' || item.status === status)
      && [roName(item), item.sales_order, item.sr_poc, item.customer_name, item.project_name, item.do_number]
        .some((v) => v?.toLowerCase().includes(q))
    ));
  }, [history, term, status]);

  const filtering = Boolean(term.trim()) || status !== 'all';

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <PageHeader title="History" subtitle="Submitted site requisites" back={{ to: '/requisite', label: 'Back to materials' }} />

      {/* Requests saved offline are not in the server's history until they are sent. */}
      {outbox.pending > 0 && (
        <Card padding="space-y-3 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-base font-semibold">Saved on this phone</p>
            <StatusBadge tone="warning">{`Waiting to send: ${outbox.pending}`}</StatusBadge>
          </div>
          {outbox.entries.map((entry) => (
            <p key={entry.id} className="text-sm text-muted-foreground">{`SO: ${entry.body.sales_order} · Items: ${entry.body.items.length}`}</p>
          ))}
          <p className="text-sm text-muted-foreground">These are saved on this phone. They will be sent when the internet is back.</p>
          <Button variant="outline" className="h-12" loading={flushing} loadingLabel="Sending…" onClick={async () => { setFlushing(true); try { await outbox.flush(); } finally { setFlushing(false); } }}>Send now</Button>
        </Card>
      )}
      {outbox.lastRejected.length > 0 && (
        <Card padding="space-y-3 p-4">
          <p role="alert" className="text-base text-destructive"><span>A saved material request was refused and removed.</span> <span>{outbox.lastRejected.map((item) => item.message).join(' ')}</span></p>
          <Button variant="outline" className="h-12" onClick={outbox.dismissRejected}>Dismiss</Button>
        </Card>
      )}

      <Card padding="space-y-4 p-4">
        <Input type="search" aria-label="Search requisite history" placeholder="RO, SO or POC Name" value={term} onChange={(e) => setTerm(e.target.value)} />
        <div className="flex flex-wrap gap-2">
          {FILTERS.map((f) => (
            <Button key={f.value} size="sm" variant={status === f.value ? 'primary' : 'outline'} aria-pressed={status === f.value} onClick={() => setStatus(f.value)}>{f.label}</Button>
          ))}
        </div>
      </Card>

      {error ? (
        <Notice tone={history.length ? 'warning' : 'danger'} title={history.length ? 'Showing saved history' : 'History unavailable'} onRetry={() => refetch()} retrying={isFetching}>
          {getApiErrorMessage(error)}
        </Notice>
      ) : null}

      {isLoading ? (
        <div className="space-y-4" aria-busy="true">
          {[0, 1, 2].map((i) => <Skeleton key={i} className="h-40 w-full" />)}
        </div>
      ) : filtered.length ? (
        <div className="space-y-4">
          {filtered.map((item) => (
            <HistoryRow key={item.id} item={item} busy={busy[item.id]} onAction={(kind, run, ok) => onAction(item.id, kind, run, ok)} />
          ))}
          {history.length === limit ? (
            <Button variant="outline" fullWidth loading={isFetching} onClick={() => setLimit(limit + PAGE)}>Load 100 more</Button>
          ) : null}
        </div>
      ) : !error ? (
        <EmptyBlock
          title={filtering ? 'No results found' : 'No history yet'}
          subtitle={filtering ? 'Try adjusting your search or filters.' : 'Your submitted requisites will appear here.'}
        />
      ) : null}
    </div>
  );
};

export default HistoryPage;
