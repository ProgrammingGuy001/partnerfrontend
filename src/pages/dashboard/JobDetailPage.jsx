import React from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import Button from '@components/common/Button';
import Loader from '@components/common/Loader';
import Card from '@components/common/Card';
import JobDetails, { JobContact } from '@components/dashboard/JobDetails';
import CallSupervisorButton from '@components/dashboard/CallSupervisorButton';
import { useJobDetail, useRoster } from '@hooks/useQueryHooks';
import { attendanceLink, collapseRosterVisits, pickVisit } from '@utils/attendanceFlow';
import { todayIST } from '@utils/istDate';
import BlockedCheckIn from '@components/dashboard/BlockedCheckIn';
import { blockedBadge, isBlockedToday } from '@utils/blockedCheckIn';
import { useToast } from '@hooks/useToast';
import { JOB_STATUS_TONE } from '@utils/status';
import StatusBadge from '@components/common/StatusBadge';
import { Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { getApiErrorMessage } from '../../api/apiErrors';
import { JOB_STATUS_LABELS } from '@utils/constants';

const JobDetailPage = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const toast = useToast();
  const { data: job, isLoading: jobLoading, error: jobError, refetch: refetchJob } = useJobDetail(id);
  const { data: roster, error: rosterError, refetch: refetchRoster, isFetching: rosterFetching } = useRoster(todayIST());
  const todayEntry = pickVisit(collapseRosterVisits(roster?.entries || []), '', id);

  React.useEffect(() => {
    if (jobError) {
      toast.error(getApiErrorMessage(jobError));
      if (jobError.status === 404) {
        navigate('/dashboard');
      }
    }
  }, [jobError, navigate, toast]);

  if (jobLoading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <Loader size="lg" text="Loading job…" />
      </div>
    );
  }

  if (jobError && jobError.status !== 404) {
    return (
      <div className="py-12 text-center">
        <h2 className="mb-2 text-2xl font-bold text-foreground">Could not load job</h2>
        <p className="mb-4 text-sm text-destructive">{getApiErrorMessage(jobError)}</p>
        <Button variant="primary" className="h-12 text-base" onClick={() => refetchJob()}>Try again</Button>
      </div>
    );
  }

  if (!job) {
    return (
      <div className="text-center py-12">
        <h2 className="text-2xl font-bold text-foreground mb-4">
          Job not found
        </h2>
        <Button variant="primary" className="h-12 text-base" onClick={() => navigate('/dashboard')}>
          Back to jobs
        </Button>
      </div>
    );
  }

  const checklists = Array.isArray(job.checklists) ? job.checklists : [];
  // The supervisor starts the job each day. Until then the job is not being worked, whatever its status says.
  const blockedToday = isBlockedToday(todayEntry);
  const working = job.status === 'in_progress' && !blockedToday;
  const statusText = (job.status === 'in_progress' && blockedBadge(todayEntry)) || JOB_STATUS_LABELS[job.status] || job.status;
  // The first checklist not yet finished is the main button; older APIs without counts fall back to the first one.
  const nextChecklistId = (checklists.find((c) => c.total_count == null || c.done_count < c.total_count) || checklists[0])?.id;

  return (
    <div className="mx-auto max-w-2xl space-y-4 pb-8">
      <Button variant="ghost" onClick={() => navigate('/dashboard')} className="-ml-3 h-12 w-fit text-base">
        <ArrowLeft className="size-5" aria-hidden="true" />
        Back to jobs
      </Button>

      <header className="space-y-2">
        <StatusBadge tone={job.status === 'in_progress' && blockedToday ? 'warning' : JOB_STATUS_TONE[job.status]} className="text-sm">
          {statusText}
        </StatusBadge>
        <h1 className="text-2xl font-semibold tracking-tight">{job.name}</h1>
      </header>

      <JobContact job={job} />
      {!blockedToday && <CallSupervisorButton phone={job.supervisor_phone} />}

      {job._partialError ? (
        <Card className="border-warning/30 bg-warning/10" padding="p-4">
          <p role="alert" className="mb-3 text-base text-warning">The job loaded, but its checklists did not. {getApiErrorMessage(job._partialError)}</p>
          <Button variant="outline" className="h-12 text-base" onClick={() => refetchJob()}>Try again</Button>
        </Card>
      ) : null}

      {working && (
        <Card title="Next: do the checklist" padding="p-4">
          {checklists.length > 0 ? (
            <div className="space-y-3">
              {checklists.map((checklist) => {
                const hasCounts = checklist.total_count != null;
                const isDone = hasCounts && checklist.total_count > 0 && checklist.done_count >= checklist.total_count;
                return (
                  <Button
                    key={checklist.id}
                    variant={checklist.id === nextChecklistId ? 'primary' : 'outline'}
                    className="h-auto min-h-14 w-full justify-between whitespace-normal py-2 text-lg"
                    onClick={() => navigate(`/dashboard/jobs/${job.id}/checklist/${checklist.id}`)}
                  >
                    <span className="min-w-0 break-words text-left">{checklist.name}</span>
                    <span className="shrink-0">
                      {isDone ? 'Done' : hasCounts ? `${checklist.done_count} of ${checklist.total_count} done` : 'Open'}
                    </span>
                  </Button>
                );
              })}
            </div>
          ) : (
            <p className="text-base text-muted-foreground">
              {job._partialError ? 'Checklists did not load. Try again above.' : 'No checklist is added yet. Ask your supervisor to add one.'}
            </p>
          )}
        </Card>
      )}

      {todayEntry && ['checked_in', 'report_due'].includes(todayEntry.status) && (
        <Button asChild size="lg" className="h-14 w-full text-lg">
          <Link to={attendanceLink(todayEntry)}>Check out</Link>
        </Button>
      )}
      {blockedToday && <BlockedCheckIn entry={todayEntry} phone={job.supervisor_phone} showText />}
      {todayEntry?.status === 'check_in_open' && !blockedToday && (
        <Button asChild size="lg" className="h-14 w-full text-lg">
          <Link to={attendanceLink(todayEntry)}>Check in</Link>
        </Button>
      )}
      {rosterError && !roster && (
        <Card className="border-warning/30 bg-warning/10" padding="space-y-3 p-4">
          <p role="alert" className="text-base text-warning">Could not check if you have this job today. Check in and check out may be missing.</p>
          <Button variant="outline" className="h-12 text-base" disabled={rosterFetching} onClick={() => refetchRoster()}>Try again</Button>
        </Card>
      )}

      {job.status === 'completed' && (
        <p role="status" className="text-lg font-medium text-success">This job is done.</p>
      )}

      {/* Closing a job, and its documents, is the supervisor's job. */}
      {working && (
        <Card padding="p-4">
          {/* Whole sentences in separate text nodes, so Hindi mode can translate each one. */}
          <p className="text-base text-muted-foreground">{'When all the work is done, tell your supervisor.'} {'They add the documents and close the job.'}</p>
        </Card>
      )}

      <details className="rounded-xl border border-border bg-card p-4">
        <summary className="flex min-h-12 cursor-pointer items-center text-base font-semibold text-foreground">More details</summary>
        <div className="mt-3 space-y-6">
          <JobDetails job={job} />
        </div>
      </details>
    </div>
  );
};

export default JobDetailPage;
