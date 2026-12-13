import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronDown, ChevronRight, History, Plus, ShoppingBasket } from 'lucide-react';
import Button from '@components/common/Button';
import Card from '@components/common/Card';
import Modal from '@components/common/Modal';
import StatusBadge from '@components/common/StatusBadge';
import { Input } from '@components/ui/input';
import { Skeleton } from '@components/ui/skeleton';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@components/ui/dialog';
import { bomAPI } from '@api/bomApi';
import { getApiErrorMessage, getApiFieldErrors } from '@api/apiErrors';
import useRequisiteStore from '@/store/requisiteStore';
import { DepartmentPicker, EmptyBlock, Field, Notice, PageHeader } from './shared';
import { addressOf, formatOrderState, parseQuantity } from './helpers';

const CABINET = 'ALL';
const BLANK = { quantity: '1', issue_description: '', responsible_department: null, component_status: '' };

const filterTree = (nodes, term) => nodes.flatMap((node) => {
  if (node.product_name.toLowerCase().includes(term)) return [node];
  const children = filterTree(node.children || [], term);
  return children.length ? [{ ...node, children }] : [];
});

const TreeNode = ({ node, depth = 0, onAdd }) => {
  const [open, setOpen] = useState(depth < 2);
  const kids = node.children || [];
  return (
    <div>
      <div className="flex items-center gap-1 py-1" style={{ paddingInlineStart: `${depth * 1.25}rem` }}>
        {kids.length ? (
          <Button variant="ghost" size="icon-sm" aria-expanded={open} aria-label={`${open ? 'Collapse' : 'Expand'} ${node.product_name}`} onClick={() => setOpen(!open)}>
            {open ? <ChevronDown /> : <ChevronRight />}
          </Button>
        ) : <span className="size-8 max-md:size-11 shrink-0" />}
        <div className="min-w-0 flex-1">
          <p className="text-sm">{node.product_name}</p>
          {node.cabinet_position ? <p className="text-xs text-muted-foreground">Position: {node.cabinet_position}</p> : null}
        </div>
        <Button variant="outline" size="icon-sm" aria-label={`Add ${node.product_name} to bucket`} onClick={() => onAdd(node)}><Plus /></Button>
      </div>
      {open ? kids.map((child, i) => <TreeNode key={`${child.product_name}-${i}`} node={child} depth={depth + 1} onAdd={onAdd} />) : null}
    </div>
  );
};

const AddDialog = ({ item, onClose, onSave }) => {
  const [form, setForm] = useState(BLANK);
  const [error, setError] = useState('');
  const set = (patch) => setForm((prev) => ({ ...prev, ...patch }));
  const save = () => {
    const quantity = parseQuantity(form.quantity);
    if (!quantity) return setError('Quantity must be greater than zero');
    onSave({ ...form, quantity, product_name: item.product_name, component_status: form.component_status || null });
  };
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Add to Bucket</DialogTitle>
          <DialogDescription>{item.product_name}</DialogDescription>
        </DialogHeader>
        <Field label="Quantity" error={error}>
          <Input type="number" inputMode="decimal" min="0" step="any" value={form.quantity} onChange={(e) => { set({ quantity: e.target.value }); setError(''); }} />
        </Field>
        <Field label="Department">
          <DepartmentPicker value={form.responsible_department} onChange={(v) => set({ responsible_department: v })} />
        </Field>
        <Field label="Component status">
          <Input value={form.component_status} maxLength={100} placeholder="e.g. damaged or missing" onChange={(e) => set({ component_status: e.target.value })} />
        </Field>
        <Field label="Issue description">
          <Input value={form.issue_description} onChange={(e) => set({ issue_description: e.target.value })} />
        </Field>
        <DialogFooter className="gap-2">
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button onClick={save}>Add</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

const RequisitePage = () => {
  const { bomData, salesOrder: loadedSO, cabinetPosition: loadedCabinet, soDetails, bucket, setBOMData, addToBucket, clearBucket } = useRequisiteStore();
  const [salesOrder, setSalesOrder] = useState(loadedSO);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});
  const [detailsError, setDetailsError] = useState('');
  const [searched, setSearched] = useState(false);
  const [selected, setSelected] = useState(null);
  const [confirmClear, setConfirmClear] = useState(false);

  const so = salesOrder.trim();
  const contextMatches = Boolean(so) && loadedSO === so && loadedCabinet === CABINET;

  const load = async () => {
    setLoading(true);
    setError('');
    setDetailsError('');
    setFieldErrors({});
    try {
      const [bom, details] = await Promise.allSettled([bomAPI.fetchBOM(so, CABINET), bomAPI.lookupSO(so)]);
      if (bom.status === 'rejected') throw bom.reason;
      setBOMData(bom.value, so, CABINET, details.status === 'fulfilled' ? details.value : null);
      setSearched(true);
      if (details.status === 'rejected') setDetailsError(getApiErrorMessage(details.reason));
    } catch (err) {
      setError(getApiErrorMessage(err));
      setFieldErrors(getApiFieldErrors(err));
    } finally {
      setLoading(false);
    }
  };

  const onLoad = (e) => {
    e.preventDefault();
    if (!so) return setError('Sales order is required');
    if (bucket.length && !contextMatches) return setConfirmClear(true);
    load();
  };

  const tree = useMemo(() => {
    if (!contextMatches) return [];
    const term = search.trim().toLowerCase();
    return term ? filterTree(bomData, term) : bomData;
  }, [bomData, contextMatches, search]);

  const address = contextMatches && soDetails ? addressOf(soDetails) : '';

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <PageHeader
        title="Site Requisite"
        subtitle="Create a material request"
        action={
          <div className="flex gap-2">
            <Button asChild variant="outline" size="sm"><Link to="/requisite/history"><History aria-hidden="true" />History</Link></Button>
            <Button asChild size="sm"><Link to="/requisite/review" aria-label={`Review requisite, ${bucket.length} items`}><ShoppingBasket aria-hidden="true" />{bucket.length}</Link></Button>
          </div>
        }
      />

      <Card title="Select order" padding="p-4">
        <form className="space-y-4" onSubmit={onLoad}>
          <Field label="Sales order" error={fieldErrors.sales_order}>
            <Input value={salesOrder} placeholder="SO-XXXXX" autoCapitalize="characters" onChange={(e) => setSalesOrder(e.target.value)} />
          </Field>
          <Button type="submit" fullWidth className="h-12" loading={loading} loadingLabel="Loading…">Load materials</Button>
        </form>
      </Card>

      {error ? <Notice onRetry={so ? load : undefined} retrying={loading}>{error}</Notice> : null}
      {detailsError && contextMatches ? (
        <Notice tone="warning" title="SO details not available yet">{detailsError}</Notice>
      ) : null}

      {loading ? (
        <Card padding="space-y-3 p-4"><Skeleton className="h-6 w-1/2" /><Skeleton className="h-12 w-full" /><Skeleton className="h-12 w-11/12" /><Skeleton className="h-12 w-5/6" /></Card>
      ) : null}

      {contextMatches && soDetails && (soDetails.customer_name || soDetails.project_name || address) ? (
        <Card padding="space-y-2 p-4">
          <p className="text-xs font-medium uppercase text-muted-foreground">Loaded order</p>
          <p className="text-base font-semibold">{soDetails.project_name || soDetails.customer_name || loadedSO}</p>
          {soDetails.project_name && soDetails.customer_name ? <p className="text-sm text-muted-foreground">{soDetails.customer_name}</p> : null}
          <div className="flex flex-wrap gap-2">
            {soDetails.order_state ? <StatusBadge tone="info">{formatOrderState(soDetails.order_state)}</StatusBadge> : null}
            {soDetails.client_order_ref ? <StatusBadge>POC · {soDetails.client_order_ref}</StatusBadge> : null}
          </div>
          {address ? <p className="border-t pt-2 text-sm text-muted-foreground">{address}</p> : null}
        </Card>
      ) : null}

      {contextMatches && bomData.length ? (
        <section className="space-y-3" aria-labelledby="materials-title">
          <div>
            <h2 id="materials-title" className="text-xl font-semibold tracking-tight">Materials</h2>
            <p className="text-sm text-muted-foreground">Tap + to add an item to your bucket.</p>
          </div>
          <Input type="search" aria-label="Search materials" placeholder="Search materials" value={search} onChange={(e) => setSearch(e.target.value)} />
          <Card padding="p-2">
            {tree.length ? (
              tree.map((node, i) => <TreeNode key={`${node.product_name}-${i}`} node={node} onAdd={setSelected} />)
            ) : (
              <EmptyBlock title="No matching materials" subtitle="Try a different product name." />
            )}
          </Card>
        </section>
      ) : searched && contextMatches && !loading && !error ? (
        <EmptyBlock title="No materials found" subtitle="Check the sales order number and try again." />
      ) : null}

      {selected ? (
        <AddDialog item={selected} onClose={() => setSelected(null)} onSave={(data) => { addToBucket(data); setSelected(null); }} />
      ) : null}

      <Modal isOpen={confirmClear} onClose={() => setConfirmClear(false)} title="Clear your bucket?" size="sm">
        <p className="mb-6 text-base text-foreground">
          The bucket belongs to a different sales order or cabinet. Clear it before loading this material list?
        </p>
        <div className="flex justify-end gap-3">
          <Button variant="outline" onClick={() => setConfirmClear(false)}>Cancel</Button>
          <Button variant="danger" onClick={() => { setConfirmClear(false); clearBucket(); load(); }}>Clear and load</Button>
        </div>
      </Modal>
    </div>
  );
};

export default RequisitePage;
