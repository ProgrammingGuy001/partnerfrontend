import React from 'react';
import { Link } from 'react-router-dom';
import { Clock3, MapPin } from 'lucide-react';
import Card from '@components/common/Card';
import Button from '@components/common/Button';
import StatusBadge from '@components/common/StatusBadge';
import { useRoster } from '@hooks/useQueryHooks';
import { ROSTER_STATUS_LABEL, ROSTER_STATUS_TONE } from '@utils/status';
import { collapseRosterVisits, pickVisit } from '@utils/attendanceFlow';

const todayISO = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

// The backend already decides where the day stands (app/routes/roster.py::_entry_status).
// Each state gets one sentence and one primary action — never two competing CTAs.
const STATE_COPY = {
  blocked: {
    headline: 'Start the job to open attendance',
    body: 'Attendance and the checklist unlock once this job is started.',
    action: (entry) => ({ label: 'Open job', to: `/dashboard/jobs/${entry.job_id}` }),
  },
  scheduled: {
    headline: 'You are scheduled',
    body: (entry) => `Check-in opens at ${entry.slot_start}.`,
    action: (entry) => ({ label: 'View job', to: `/dashboard/jobs/${entry.job_id}` }),
  },
  check_in_open: {
    headline: 'Check in now',
    body: 'Take your site photo to start this visit.',
    action: (entry) => ({ label: 'Check in', to: `/attendance?entry=${entry.id}` }),
  },
  checked_in: {
    headline: 'You are on site',
    body: 'Work through the checklist. When leaving, submit your report and check out together.',
    action: (entry) => ({ label: 'Open job', to: `/dashboard/jobs/${entry.job_id}` }),
    secondary: (entry) => ({ label: 'Check out', to: `/attendance?entry=${entry.id}` }),
  },
  report_due: {
    headline: 'Finish your visit',
    body: 'Your scheduled visit has ended. Submit the report as you check out.',
    action: (entry) => ({ label: 'Report & check out', to: `/attendance?entry=${entry.id}` }),
  },
  completed: {
    headline: 'Visit complete',
    body: 'Your checkout and report are recorded for this job.',
    action: (entry) => ({ label: 'View job', to: `/dashboard/jobs/${entry.job_id}` }),
  },
  auto_closed: {
    headline: 'Closed automatically',
    body: 'You were checked out by the system. Tell your supervisor if that is wrong.',
    action: (entry) => ({ label: 'View job', to: `/dashboard/jobs/${entry.job_id}` }),
  },
  missed: {
    headline: 'Slot missed',
    body: 'No check-in was recorded for this slot.',
    action: (entry) => ({ label: 'View job', to: `/dashboard/jobs/${entry.job_id}` }),
  },
};

const resolve = (value, entry) => (typeof value === 'function' ? value(entry) : value);

const TodayCard = () => {
  const today = todayISO();
  const { data = { entries: [] }, isLoading, error, refetch, isFetching } = useRoster(today);
  const entries = collapseRosterVisits(data.entries || []);
  const entry = pickVisit(entries);

  if (isLoading) {
    return (
      <Card className="py-6" padding="p-5">
        <div className="h-5 w-32 animate-pulse rounded bg-muted" />
        <div className="mt-3 h-4 w-56 animate-pulse rounded bg-muted" />
        <div className="mt-5 h-10 w-36 animate-pulse rounded-lg bg-muted" />
      </Card>
    );
  }

  const connectionNotice = error ? (
    <div role="alert" className="space-y-3">
      <p className="text-sm text-muted-foreground">
        {entry ? 'Showing your saved schedule. Recent changes could not be loaded.' : 'Your schedule could not be loaded. Check your connection and try again.'}
      </p>
      <Button variant="outline" onClick={() => refetch()} disabled={isFetching}>
        {isFetching ? 'Checking…' : 'Try again'}
      </Button>
    </div>
  ) : null;

  if (error && !entry) {
    return <Card className="py-6" padding="p-5">{connectionNotice}</Card>;
  }

  if (!entry) {
    return (
      <Card className="py-6" padding="p-5">
        <p className="text-sm font-semibold text-foreground">No assignment today</p>
        <p className="mt-1 text-sm text-muted-foreground">
          Your supervisor has not rostered you for a slot today. Your jobs are listed below.
        </p>
      </Card>
    );
  }

  const copy = STATE_COPY[entry.status] || STATE_COPY.scheduled;
  const action = resolve(copy.action, entry);
  const secondary = copy.secondary ? resolve(copy.secondary, entry) : null;
  const remaining = entries.length - 1;

  return (
    <Card className="py-6" padding="flex flex-col gap-4 p-5">
      {connectionNotice}
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-sm font-semibold text-muted-foreground">Today</p>
            <h2 className="mt-1 truncate text-xl font-semibold tracking-tight text-foreground">{entry.job?.name}</h2>
          </div>
          <StatusBadge tone={ROSTER_STATUS_TONE[entry.status]}>
            {ROSTER_STATUS_LABEL[entry.status] || entry.status}
          </StatusBadge>
        </div>

        <div className="flex flex-wrap gap-x-4 gap-y-1.5 text-sm text-muted-foreground">
          <span className="inline-flex items-center gap-1.5">
            <Clock3 className="h-4 w-4 shrink-0" aria-hidden="true" />
            {entry.span_slots > 1 ? 'Full day' : `Slot ${entry.slot_number}`} · <span className="font-mono tabular-nums">{entry.slot_start}–{entry.span_end}</span>
          </span>
          <span className="inline-flex min-w-0 items-center gap-1.5">
            <MapPin className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span className="truncate">
              {entry.job?.service_location || entry.job?.customer_city || 'Location pending'}
            </span>
          </span>
        </div>

        <p className="text-sm text-foreground">
          <span className="font-semibold">{copy.headline}.</span>{' '}
          <span className="text-muted-foreground">{resolve(copy.body, entry)}</span>
        </p>

        {/* Full-width, thumb-sized actions on phones; inline on wider screens. */}
        <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center sm:gap-3">
          <Button asChild size="lg" className="h-12 w-full text-base sm:h-10 sm:w-auto sm:text-sm">
            <Link to={action.to}>{action.label}</Link>
          </Button>
          {secondary && (
            <Button asChild variant="outline" size="lg" className="h-11 w-full sm:h-10 sm:w-auto">
              <Link to={secondary.to}>{secondary.label}</Link>
            </Button>
          )}
          {remaining > 0 && (
            <Link to="/roster" className="py-2 text-center text-sm font-semibold text-primary underline-offset-4 hover:underline sm:py-0">
              +{remaining} more visit{remaining === 1 ? '' : 's'} today
            </Link>
          )}
      </div>
    </Card>
  );
};

export default TodayCard;
