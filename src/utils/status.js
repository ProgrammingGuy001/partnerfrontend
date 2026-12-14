// Job and roster states, their tone and their wording — the single source both the
// job cards and the day view read from.
export const JOB_STATUS_TONE = {
  created: 'neutral',
  pending_approval: 'warning',
  creation_rejected: 'danger',
  in_progress: 'info',
  paused: 'warning',
  completed: 'success',
};

export const ROSTER_STATUS_TONE = {
  blocked: 'neutral',
  scheduled: 'info',
  check_in_open: 'warning',
  checked_in: 'info',
  report_due: 'warning',
  completed: 'success',
  auto_closed: 'neutral',
  missed: 'danger',
};

export const ROSTER_STATUS_LABEL = {
  blocked: 'Not started',
  scheduled: 'Scheduled',
  check_in_open: 'Check in open',
  checked_in: 'On site',
  report_due: 'Report due',
  completed: 'Done',
  auto_closed: 'Checked out for you',
  missed: 'Missed',
};

// A paused job reads "Paused", never "Not started".
export const rosterStatusLabel = (entry) =>
  entry.status === 'blocked' && entry.job?.status === 'paused'
    ? 'Paused'
    : ROSTER_STATUS_LABEL[entry.status] || entry.status;

// Friendly words for raw job and order states; anything unknown is spaced out, never shown with underscores.
const STATE_WORDS = {
  created: 'Not started',
  pending_approval: 'Waiting for approval',
  creation_rejected: 'Rejected',
  in_progress: 'Working',
  paused: 'Paused',
  completed: 'Done',
  pending: 'Waiting',
  approved: 'Approved',
  rejected: 'Rejected',
};
export const statusLabel = (status) => {
  const key = String(status || '');
  if (STATE_WORDS[key]) return STATE_WORDS[key];
  const words = key.replaceAll('_', ' ');
  return words.charAt(0).toUpperCase() + words.slice(1);
};
export const jobStatusText = statusLabel;
