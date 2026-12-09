import React from 'react';
import { Link } from 'react-router-dom';
import { Clock3, MapPin, Phone } from 'lucide-react';
import Card from '@components/common/Card';
import Button from '@components/common/Button';
import { useJobDetail, useRoster } from '@hooks/useQueryHooks';
import { collapseRosterVisits, pickVisit } from '@utils/attendanceFlow';

const todayISO = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

// The backend decides where the day stands (app/routes/roster.py::_entry_status).
// Check-in starts or resumes the job, so a job that is not started needs one action only.
// Each state gets one sentence and one primary action, never two competing ones.
const jobLink = (entry) => ({ label: 'Open job', to: `/dashboard/jobs/${entry.job_id}` });
const checkInLink = (entry) => `/attendance?entry=${entry.id}`;
const STATE_COPY = {
  blocked: {
    headline: (entry) => (entry.job?.status === 'paused' ? 'Paused' : 'Not started'),
    body: (entry) => (entry.job?.status === 'paused' ? 'Check in to resume work.' : 'Check in to start work.'),
    action: (entry) => ({
      label: entry.job?.status === 'paused' ? 'Check in to resume work' : 'Check in and start work',
      to: checkInLink(entry),
    }),
  },
  scheduled: {
    headline: 'Check in not open yet',
    body: (entry) => `Check in opens at ${entry.slot_start}.`,
    action: jobLink,
  },
  check_in_open: {
    headline: 'Check in now',
    body: 'Take a photo at the site to begin.',
    action: (entry) => ({
      label: entry.job?.status === 'in_progress' ? 'Check in' : entry.job?.status === 'paused' ? 'Check in to resume work' : 'Check in and start work',
      to: checkInLink(entry),
    }),
  },
  checked_in: {
    headline: 'You are on site',
    body: 'Do the checklist. When you leave, send your report and check out.',
    action: jobLink,
    secondary: (entry) => ({ label: 'Check out', to: checkInLink(entry) }),
  },
  report_due: {
    headline: 'Send your report',
    body: 'Your time on site is over. Send the report and check out.',
    action: (entry) => ({ label: 'Send report and check out', to: checkInLink(entry) }),
  },
  completed: {
    headline: 'Done for today',
    body: 'Your check out and report are saved.',
    action: jobLink,
  },
  auto_closed: {
    headline: 'Checked out for you',
    body: 'The app checked you out. Tell your supervisor if this is wrong.',
    action: jobLink,
  },
  missed: {
    headline: 'You missed check in',
    body: 'No check in was saved for this time.',
    action: jobLink,
  },
};

const resolve = (value, entry) => (typeof value === 'function' ? value(entry) : value);

const TodayCard = () => {
  const today = todayISO();
  const { data = { entries: [] }, isLoading, error, refetch, isFetching } = useRoster(today);
  const entries = collapseRosterVisits(data.entries || []);
  const entry = pickVisit(entries);

  // Only a job that loaded with no checklists gets the "no checklist" note; a failed load says nothing.
  const { data: jobDetail } = useJobDetail(entry?.job_id);
  const noChecklist = Boolean(jobDetail) && !jobDetail._partialError && (jobDetail.checklists || []).length === 0
    && ['blocked', 'check_in_open', 'checked_in', 'report_due'].includes(entry?.status);
  const supervisorPhone = jobDetail?.supervisor_phone || entry?.job?.supervisor_phone;

  if (isLoading) {
    return (
      <Card className="py-6" padding="p-5">
        <div className="h-5 w-32 animate-pulse rounded bg-muted" />
        <div className="mt-3 h-4 w-56 animate-pulse rounded bg-muted" />
        <div className="mt-5 h-14 w-full animate-pulse rounded-lg bg-muted" />
      </Card>
    );
  }

  const connectionNotice = error ? (
    <div role="alert" className="space-y-3">
      <p className="text-base text-muted-foreground">
        {entry ? 'Showing what was saved. Latest changes could not be loaded.' : 'Could not load your job for today. Check your internet and try again.'}
      </p>
      <Button variant="outline" className="h-12 w-full sm:w-auto" onClick={() => refetch()} disabled={isFetching}>
        {isFetching ? 'Loading…' : 'Try again'}
      </Button>
    </div>
  ) : null;

  if (error && !entry) {
    return <Card className="py-6" padding="p-5">{connectionNotice}</Card>;
  }

  if (!entry) {
    return (
      <Card className="py-6" padding="p-5">
        <p className="text-lg font-semibold text-foreground">No job today</p>
        <p className="mt-1 text-base text-muted-foreground">
          Your supervisor has not given you a job today. All your jobs are below.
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
        <div className="min-w-0">
          <p className="text-base font-semibold text-muted-foreground">Today</p>
          <h2 className="mt-1 text-2xl font-semibold tracking-tight text-foreground">{resolve(copy.headline, entry)}</h2>
          <p className="mt-1 text-base text-muted-foreground">{resolve(copy.body, entry)}</p>
        </div>

        <div className="flex flex-col gap-1 text-base text-foreground">
          <span className="line-clamp-2 font-semibold">{entry.job?.name}</span>
          <span className="inline-flex items-center gap-1.5 text-muted-foreground">
            <Clock3 className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span className="font-mono tabular-nums">{entry.slot_start}–{entry.span_end}</span>
          </span>
          <span className="inline-flex min-w-0 items-center gap-1.5 text-muted-foreground">
            <MapPin className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span className="line-clamp-2">
              {entry.job?.service_location || entry.job?.customer_city || 'Location not set'}
            </span>
          </span>
        </div>

        {noChecklist && (
          <div className="space-y-2 rounded-lg border border-warning/30 bg-warning/10 p-3">
            <p className="text-base text-foreground">Your supervisor has not added a checklist yet.</p>
            {supervisorPhone ? (
              <Button asChild variant="outline" className="h-12 w-full sm:w-auto">
                <a href={`tel:${supervisorPhone}`}><Phone className="size-5" aria-hidden="true" />Call your supervisor</a>
              </Button>
            ) : (
              <p className="text-base font-semibold text-foreground">Call your supervisor.</p>
            )}
          </div>
        )}

        {/* Full-width, thumb-sized actions on phones; inline on wider screens. */}
        <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center sm:gap-3">
          <Button asChild size="lg" className="h-14 w-full text-lg sm:h-12 sm:w-auto">
            <Link to={action.to}>{action.label}</Link>
          </Button>
          {secondary && (
            <Button asChild variant="outline" size="lg" className="h-12 w-full sm:w-auto">
              <Link to={secondary.to}>{secondary.label}</Link>
            </Button>
          )}
          {remaining > 0 && (
            <Link to="/attendance" className="py-3 text-center text-base font-semibold text-primary underline-offset-4 hover:underline sm:py-0">
              See {remaining} more today
            </Link>
          )}
      </div>
    </Card>
  );
};

export default TodayCard;
