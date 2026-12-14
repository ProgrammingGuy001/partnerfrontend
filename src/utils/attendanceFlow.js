// A job spanning both halves of a day is one visit. The API records it on
// the first slot, including when a link points at the second slot.
// Directly assigned jobs arrive as entries with id null and no slot: they are the
// same thing to the installer, and are sent with the job id instead of an entry id.
const isReal = (entry) => entry.id != null;

// What identifies a visit in links and state: its entry id, or the job when there is none.
export const visitKey = (entry) => (isReal(entry) ? String(entry.id) : `job:${entry.job_id}`);

export const attendanceLink = (entry) =>
  isReal(entry) ? `/attendance?entry=${entry.id}` : `/attendance?job=${entry.job_id}`;

export const collapseRosterVisits = (entries) => {
  const visits = new Map();
  for (const entry of entries) {
    const key = `${entry.work_date || ''}:${entry.job_id}`;
    const current = visits.get(key);
    const start = (e) => e.slot_start ?? e.slot_number ?? '';
    const first = !current || (isReal(entry) && !isReal(current)) || (isReal(entry) === isReal(current) && start(entry) < start(current)) ? entry : current;
    visits.set(key, {
      ...first,
      span_end: [current?.span_end, entry.slot_end].filter(Boolean).sort().pop() ?? null,
      span_slots: (current?.span_slots || 0) + 1,
      entry_ids: [...(current?.entry_ids || []), ...(isReal(entry) ? [String(entry.id)] : [])],
    });
  }
  return [...visits.values()];
};

const PRIORITY = ['report_due', 'checked_in', 'check_in_open', 'blocked', 'scheduled', 'missed', 'completed', 'auto_closed'];
export const pickVisit = (visits, entryId = '', jobId = '') =>
  entryId || jobId
  ? visits.find((visit) => entryId ? visit.entry_ids.includes(String(entryId)) : String(visit.job_id) === String(jobId))
  : [...visits].sort((a, b) => {
    const rank = (status) => PRIORITY.includes(status) ? PRIORITY.indexOf(status) : PRIORITY.length;
    return rank(a.status) - rank(b.status) || String(a.slot_start ?? a.slot_number ?? '').localeCompare(String(b.slot_start ?? b.slot_number ?? ''));
  })[0];

export const visitAttendanceType = (visit) =>
  ['checked_in', 'report_due'].includes(visit?.status) ? 'check_out' : 'check_in';

// Checking out always works; checking in waits for the supervisor (blocked_reason).
export const visitCanRecord = (visit) =>
  ['checked_in', 'report_due'].includes(visit?.status)
  || (visit?.status === 'check_in_open' && !visit?.blocked_reason);

// Time of the visit for display; assigned jobs have none.
export const visitTime = (visit) => (visit?.slot_start && visit?.span_end ? `${visit.slot_start}–${visit.span_end}` : '');
