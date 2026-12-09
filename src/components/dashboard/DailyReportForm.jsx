// Daily Installation Report fields. Only "what did you finish" is required; every
// other section sits behind one "Add more details" fold so the first screen is a
// single question.
import React, { useState } from 'react';
import { CircleX } from 'lucide-react';
import {
  addReportRow,
  emptyProgressRow,
  emptyUpcomingRow,
  LIMITS,
  MAX_PROGRESS_PHOTOS,
  MAX_REPORT_ROWS,
} from '@utils/dailyReport';
import Button from '@components/common/Button';
import { Input } from '@components/ui/input';

const inputClass = 'h-12 text-base md:text-base';
const textareaClass = 'w-full min-h-12 rounded-md border border-input bg-background px-3 py-3 text-base outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50';

const Field = ({ label, children }) => (
  <label className="flex flex-col gap-1">
    <span className="text-sm font-medium text-muted-foreground">{label}</span>
    {children}
  </label>
);

const Group = ({ title, children }) => (
  <div className="space-y-3">
    <p className="text-base font-semibold text-foreground">{title}</p>
    {children}
  </div>
);

const AddButton = ({ onClick, children }) => <Button variant="outline" className="h-12 w-full text-base" onClick={onClick}>{children}</Button>;

const MANPOWER_ROWS = [
  ['Installers', 'num_ips', 'ip_in_time', 'ip_out_time'],
  ['Helpers', 'num_helpers', 'helper_in_time', 'helper_out_time'],
  ['Labourers', 'num_labour', 'labour_in_time', 'labour_out_time'],
];

const DailyReportForm = ({ reportData, setReportData, progressPhotos, onAddPhotos, onRemovePhoto }) => {
  const [visibleManpowerRows, setVisibleManpowerRows] = useState(() =>
    MANPOWER_ROWS.reduce(
      (visible, [, ...fields], index) => (fields.some((field) => reportData[field]) ? index + 1 : visible),
      1,
    ),
  );

  const set = (key, value) => setReportData((current) => ({ ...current, [key]: value }));
  const setRow = (key, index, patch) => setReportData((current) => ({
    ...current,
    [key]: current[key].map((item, i) => (i === index ? { ...item, ...patch } : item)),
  }));
  const addRow = (key, row) => setReportData((current) => ({ ...current, [key]: addReportRow(current[key], row) }));

  return <>
    <Group title="What did you finish today?">
      {reportData.accomplishments.map((value, index) => (
        <Field key={index} label={`Work ${index + 1}`}>
          <Input
            value={value}
            required={index === 0}
            maxLength={LIMITS.action}
            placeholder="Example: fitted 4 wall cabinets"
            onChange={(event) => set('accomplishments', reportData.accomplishments.map((item, i) => (i === index ? event.target.value : item)))}
            className={inputClass}
          />
        </Field>
      ))}
      {reportData.accomplishments.length < MAX_REPORT_ROWS && (
        <AddButton onClick={() => addRow('accomplishments', '')}>Add another line</AddButton>
      )}
    </Group>

    <details className="rounded-lg border border-border p-4">
      <summary className="flex min-h-12 cursor-pointer items-center text-base font-semibold text-foreground">Add more details (optional)</summary>
      <div className="mt-4 space-y-6">
        <Group title="More about work finished">
          {reportData.completed_work.map((row, index) => (
            <div key={index} className="space-y-3 rounded-lg border border-border p-3">
              <Field label="What was finished">
                <Input value={row.action_item} maxLength={LIMITS.action} onChange={(event) => setRow('completed_work', index, { action_item: event.target.value })} className={inputClass} />
              </Field>
              <Field label="Date finished">
                <Input type="date" value={row.date} onChange={(event) => setRow('completed_work', index, { date: event.target.value })} className={inputClass} />
              </Field>
              <Field label="Any problems?">
                <textarea rows={2} value={row.challenges_faced} maxLength={LIMITS.notes} placeholder="Delays, blockers, rework" onChange={(event) => setRow('completed_work', index, { challenges_faced: event.target.value })} className={textareaClass} />
              </Field>
            </div>
          ))}
          {reportData.completed_work.length < MAX_REPORT_ROWS && (
            <AddButton onClick={() => addRow('completed_work', emptyProgressRow())}>Add more finished work</AddButton>
          )}
        </Group>

        <Group title="People who worked today">
          {MANPOWER_ROWS.slice(0, visibleManpowerRows).map(([label, count, inTime, outTime]) => (
            <div key={label} className="space-y-3 rounded-lg border border-border p-3">
              <p className="text-base font-medium text-foreground">{label}</p>
              <Field label="How many">
                {/* text + inputMode, not type=number: maxLength is ignored on
                    number inputs, and the server caps these at 20 chars. */}
                <Input type="text" inputMode="numeric" pattern="[0-9]*" placeholder="0" value={reportData[count]} maxLength={LIMITS.short} onChange={(event) => set(count, event.target.value)} className={inputClass} />
              </Field>
              <div className="grid grid-cols-2 gap-3">
                <Field label="Came at"><Input type="time" value={reportData[inTime]} onChange={(event) => set(inTime, event.target.value)} className={inputClass} /></Field>
                <Field label="Left at"><Input type="time" value={reportData[outTime]} onChange={(event) => set(outTime, event.target.value)} className={inputClass} /></Field>
              </div>
            </div>
          ))}
          {visibleManpowerRows < MANPOWER_ROWS.length && (
            <AddButton onClick={() => setVisibleManpowerRows((current) => current + 1)}>Add another type of worker</AddButton>
          )}
          <Field label="Total days worked by all people">
            <Input type="text" inputMode="decimal" placeholder="Example: 3 people for 2 days is 6" value={reportData.mandays} maxLength={LIMITS.short} onChange={(event) => set('mandays', event.target.value)} className={inputClass} />
          </Field>
        </Group>

        <Group title="Work planned for tomorrow">
          {reportData.upcoming_work.map((row, index) => (
            <div key={index} className="space-y-3 rounded-lg border border-border p-3">
              <Field label="What you will do">
                <Input value={row.action_item} maxLength={LIMITS.action} onChange={(event) => setRow('upcoming_work', index, { action_item: event.target.value })} className={inputClass} />
              </Field>
              <Field label="Date planned">
                <Input type="date" value={row.date} onChange={(event) => setRow('upcoming_work', index, { date: event.target.value })} className={inputClass} />
              </Field>
              <Field label="Possible problems">
                <textarea rows={2} value={row.potential_issues} maxLength={LIMITS.notes} placeholder="Missing material, access, other risks" onChange={(event) => setRow('upcoming_work', index, { potential_issues: event.target.value })} className={textareaClass} />
              </Field>
            </div>
          ))}
          {reportData.upcoming_work.length < MAX_REPORT_ROWS && (
            <AddButton onClick={() => addRow('upcoming_work', emptyUpcomingRow())}>Add planned work</AddButton>
          )}
        </Group>

        <Group title={`Extra photos (${progressPhotos.length} of ${MAX_PROGRESS_PHOTOS})`}>
          <p className="text-sm text-muted-foreground">JPG or PNG, up to 2 MB each. They are added to the end of your report.</p>
          <input
            type="file"
            aria-label="Add extra photos"
            accept="image/jpeg,image/png"
            multiple
            disabled={progressPhotos.length >= MAX_PROGRESS_PHOTOS}
            onChange={onAddPhotos}
            className="min-h-12 w-full rounded-md border border-input bg-background px-3 py-2 text-base"
          />
          {progressPhotos.length > 0 && (
            <div className="grid grid-cols-2 gap-3">
              {progressPhotos.map(({ file, preview }, index) => (
                <div key={`${file.name}-${index}`} className="relative overflow-hidden rounded-lg border border-border">
                  <img src={preview} alt={`Extra photo ${index + 1}`} className="h-28 w-full object-cover" />
                  <Button
                    variant="danger"
                    aria-label={`Remove extra photo ${index + 1}`}
                    onClick={() => onRemovePhoto(index)}
                    className="absolute right-1 top-1 size-12 rounded-full p-0"
                  >
                    <CircleX className="size-6" />
                  </Button>
                </div>
              ))}
            </div>
          )}
        </Group>
      </div>
    </details>
  </>;
};

export default DailyReportForm;
