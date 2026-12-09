// components/Checklist/ChecklistItem.jsx
import React, { useEffect, useRef, useState } from 'react';
import useChecklistStore from '../../store/checklistStore';
import { Camera, CircleCheck, File, Square } from 'lucide-react';
import { compressImageFile } from '../../utils/image';
import Button from '../common/Button';
import Card from '../common/Card';
import StatusBadge from '../common/StatusBadge';
import { getApiErrorMessage } from '../../api/apiErrors';

const STATUS = {
  approved: { label: 'Approved', tone: 'success' },
  rejected: { label: 'Needs fixing', tone: 'danger' },
  checked: { label: 'Sent for checking', tone: 'warning' },
  pending: { label: 'Not done', tone: 'neutral' },
};

const statusKey = (item) => {
  if (item.review_status === 'approved') return 'approved';
  if (item.review_status === 'rejected') return 'rejected';
  return item.checked ? 'checked' : 'pending';
};

// Every action saves straight away. If the save fails the typed note stays on
// screen and a "Try again" button repeats the same save.
const ChecklistItem = ({ item }) => {
  const [note, setNote] = useState(item.comment || '');
  const [uploading, setUploading] = useState(false);
  const [problem, setProblem] = useState('');
  const retry = useRef(null);
  const uploadedUrl = useRef(null); // photo already on the server; a retry links it instead of sending it again

  const saveItem = useChecklistStore((s) => s.saveItem);
  const uploadDocument = useChecklistStore((s) => s.uploadDocument);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    // A failed save reverts this item; do not wipe what the installer typed.
    if (!retry.current) setNote(item.comment || '');
  }, [item.comment]);

  const run = async (action) => {
    retry.current = action;
    setProblem('');
    setSaving(true);
    try {
      await action();
      retry.current = null;
    } catch (error) {
      setProblem(getApiErrorMessage(error));
    } finally {
      setSaving(false);
    }
  };

  const save = (changes) => run(() => saveItem(item.id, changes));

  const hasPhoto = Boolean(item.document_link);
  const hasNote = Boolean(note.trim());

  const markDone = () => save({ checked: true, comment: note.trim() });

  const saveNote = () => {
    if (note !== (item.comment || '')) save({ comment: note });
  };

  const addPhoto = (event) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    setUploading(true);
    uploadedUrl.current = null;
    run(async () => {
      const toSend = uploadedUrl.current || await compressImageFile(file);
      await uploadDocument(item.id, toSend, null, (url) => { uploadedUrl.current = url; });
      uploadedUrl.current = null;
    }).finally(() => setUploading(false));
  };

  const status = STATUS[statusKey(item)];

  return (
    <Card padding="p-4">
      <div className="space-y-4">
        <div className="flex items-start justify-between gap-3">
          <p className={`text-lg font-medium ${item.checked ? 'text-muted-foreground' : 'text-foreground'}`}>{item.text}</p>
          <StatusBadge tone={status.tone} className="shrink-0">{status.label}</StatusBadge>
        </div>

        {item.admin_comment && (
          <p className="rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-base text-destructive">
            Supervisor says: {item.admin_comment}
          </p>
        )}

        <div className="flex flex-wrap items-center gap-3">
          <Button asChild variant="outline" className="h-12 text-base" disabled={saving}>
            <label className="cursor-pointer">
              <Camera className="size-5" aria-hidden="true" />
              {uploading ? 'Sending photo…' : item.document_link ? 'Take new photo' : 'Take photo'}
              <input
                type="file"
                accept="image/*"
                capture="environment"
                className="sr-only"
                disabled={saving}
                onChange={addPhoto}
              />
            </label>
          </Button>
          {item.document_link && (
            <a href={item.document_link} target="_blank" rel="noopener noreferrer" className="inline-flex h-12 items-center gap-1 text-base font-semibold text-primary underline-offset-4 hover:underline">
              <File className="size-5" aria-hidden="true" />
              See photo
            </a>
          )}
        </div>

        <textarea
          value={note}
          onChange={(event) => setNote(event.target.value)}
          onBlur={saveNote}
          rows={2}
          aria-label={`Note for ${item.text}`}
          placeholder="Write a short note"
          className="w-full rounded-lg border border-input bg-card px-3 py-2 text-base text-foreground focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
        />

        {!item.checked && (
          <ul aria-label="Needed to mark this done" className="space-y-1 text-base">
            <li className="font-medium text-foreground">Needs: a photo and a short note</li>
            {[['A photo', hasPhoto], ['A short note', hasNote]].map(([label, ok]) => (
              <li key={label} className={`flex items-center gap-2 ${ok ? 'text-success' : 'text-muted-foreground'}`}>
                {ok ? <CircleCheck className="size-5" aria-hidden="true" /> : <Square className="size-5" aria-hidden="true" />}
                {label}
                <span className="sr-only">{ok ? ' added' : ' still needed'}</span>
              </li>
            ))}
          </ul>
        )}

        {problem && (
          <div role="alert" className="space-y-2">
            <p className="text-base font-medium text-destructive">{problem}</p>
            {retry.current && (
              <Button variant="outline" className="h-12 text-base" onClick={() => run(retry.current)} disabled={saving}>
                Try again
              </Button>
            )}
          </div>
        )}

        {item.review_status === 'approved' ? null : item.checked ? (
          <Button variant="outline" className="h-12 w-full text-base" onClick={() => save({ checked: false })} disabled={saving}>
            Undo
          </Button>
        ) : (
          <Button className="h-12 w-full text-base" onClick={markDone} loading={saving} loadingLabel="Saving…" disabled={saving || !hasPhoto || !hasNote}>
            <CircleCheck className="size-5" aria-hidden="true" />
            Mark done
          </Button>
        )}
      </div>
    </Card>
  );
};

export default ChecklistItem;
