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

export const statusLabel = (status) => (status || '').replaceAll('_', ' ');
