import React, { useState } from 'react';
import Button from '@components/common/Button';
import Card from '@components/common/Card';
import Modal from '@components/common/Modal';
import StatusBadge from '@components/common/StatusBadge';
import { Input } from '@components/ui/input';
import useRequisiteStore from '@/store/requisiteStore';
import { DepartmentPicker, Field } from './shared';
import { parseQuantity } from './helpers';

// One bucket item, editable in place. Shared by the bucket and review pages.
const BucketItemCard = ({ item, index }) => {
  const removeFromBucket = useRequisiteStore((s) => s.removeFromBucket);
  const updateBucketItem = useRequisiteStore((s) => s.updateBucketItem);
  const [form, setForm] = useState(null);
  const [error, setError] = useState('');
  const [confirmRemove, setConfirmRemove] = useState(false);
  const set = (patch) => setForm((prev) => ({ ...prev, ...patch }));

  const startEdit = () => {
    setError('');
    setForm({
      quantity: String(item.quantity || 1),
      issue_description: item.issue_description || '',
      responsible_department: item.responsible_department || null,
      component_status: item.component_status || '',
    });
  };

  const save = () => {
    const quantity = parseQuantity(form.quantity);
    if (!quantity) {
      setError('Quantity must be greater than zero');
      return;
    }
    updateBucketItem(item.product_name, {
      quantity,
      issue_description: form.issue_description,
      responsible_department: form.responsible_department,
      component_status: form.component_status || null,
    });
    setForm(null);
  };

  return (
    <Card padding="space-y-4 p-4">
      <p className="text-base font-semibold">{index + 1}. {item.product_name}</p>
      {form ? (
        <div className="space-y-4">
          <Field label="Quantity" error={error}>
            <Input type="number" inputMode="decimal" min="0" step="any" value={form.quantity} onChange={(e) => set({ quantity: e.target.value })} />
          </Field>
          <Field label="Component status">
            <Input value={form.component_status} maxLength={100} placeholder="e.g. damaged or missing" onChange={(e) => set({ component_status: e.target.value })} />
          </Field>
          <Field label="Department">
            <DepartmentPicker value={form.responsible_department} onChange={(v) => set({ responsible_department: v })} />
          </Field>
          <Field label="Issue description">
            <Input value={form.issue_description} onChange={(e) => set({ issue_description: e.target.value })} />
          </Field>
          <div className="flex gap-3">
            <Button variant="outline" className="flex-1" onClick={() => setForm(null)}>Cancel</Button>
            <Button className="flex-1" onClick={save}>Save changes</Button>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
            <span>Qty: <span className="font-semibold text-foreground">{item.quantity || 1}</span></span>
            {item.responsible_department ? <StatusBadge tone="info">{item.responsible_department}</StatusBadge> : null}
            {item.component_status ? <StatusBadge>{item.component_status}</StatusBadge> : null}
          </div>
          <p className="text-sm text-muted-foreground">Issue: {item.issue_description || 'Not specified'}</p>
          <div className="flex gap-3">
            <Button variant="outline" className="flex-1" onClick={startEdit}>Edit</Button>
            <Button variant="danger" className="flex-1" onClick={() => setConfirmRemove(true)}>Remove</Button>
          </div>
        </div>
      )}
      <Modal isOpen={confirmRemove} onClose={() => setConfirmRemove(false)} title={`Remove "${item.product_name}" from bucket?`} size="sm">
        <div className="flex justify-end gap-3">
          <Button variant="outline" onClick={() => setConfirmRemove(false)}>Cancel</Button>
          <Button variant="danger" onClick={() => removeFromBucket(item.product_name)}>Remove</Button>
        </div>
      </Modal>
    </Card>
  );
};

export default BucketItemCard;
