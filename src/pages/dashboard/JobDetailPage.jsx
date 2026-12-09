import React from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import Button from '@components/common/Button';
import Loader from '@components/common/Loader';
import Card from '@components/common/Card';
import JobDetails, { JobContact } from '@components/dashboard/JobDetails';
import CallSupervisorButton from '@components/dashboard/CallSupervisorButton';
import { useFinishJob, useJobDetail, useRoster } from '@hooks/useQueryHooks';
import { collapseRosterVisits, pickVisit } from '@utils/attendanceFlow';
import { useToast } from '@hooks/useToast';
import { JOB_STATUS_TONE } from '@utils/status';
import StatusBadge from '@components/common/StatusBadge';
import { Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@components/ui/dialog';
import { dashboardApi } from '@api/dashboardApi';
import {
  DOCUMENT_LABELS,
  closureDocuments,
  completionDocumentLink,
} from '@utils/jobDocuments';
import { getApiErrorMessage } from '../../api/apiErrors';
import { JOB_STATUS_LABELS } from '@utils/constants';

const DOCUMENT_HELP = {
  handover: 'The form the customer signs to accept the work.',
  ncr: 'The quality report. Your supervisor makes it, so ask them if it is missing.',
  project_report: 'The final report of the work you did on this job.',
  measurement_report: 'The measurements you took at the site.',
  readiness_report: 'The report on whether the site is ready for work.',
  validation_report: 'The report on checking the site against the plan.',
};

const todayISO = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

const JobDetailPage = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const toast = useToast();
  const { data: job, isLoading: jobLoading, error: jobError, refetch: refetchJob } = useJobDetail(id);
  const { mutateAsync: finishJob, isPending: finishing } = useFinishJob(id);
  const { data: roster, error: rosterError, refetch: refetchRoster, isFetching: rosterFetching } = useRoster(todayISO());
  const todayEntry = pickVisit(collapseRosterVisits(roster?.entries || []), '', id);
  const [uploadingDocument, setUploadingDocument] = React.useState(null);
  const [confirmFinish, setConfirmFinish] = React.useState(false);
  const [finishError, setFinishError] = React.useState('');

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
  const canFinish = job.status === 'in_progress';
  // The first checklist not yet finished is the main button; older APIs without counts fall back to the first one.
  const nextChecklistId = (checklists.find((c) => c.total_count == null || c.done_count < c.total_count) || checklists[0])?.id;
  const requiredCompletionDocuments = closureDocuments(job.type);
  const allCompletionDocumentsAttached = requiredCompletionDocuments.every((slot) =>
    completionDocumentLink(job, slot),
  );

  const handleFinish = async () => {
    try {
      await finishJob({});
      setConfirmFinish(false);
      toast.success('Handed over to customer');
    } catch (error) {
      // The backend says which document is missing; keep the dialog open and show it there.
      setFinishError(getApiErrorMessage(error));
    }
  };

  const handleCompletionDocumentUpload = async (slot, event) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    setUploadingDocument(slot);
    try {
      await dashboardApi.uploadCompletionDocument(id, slot, file);
      await refetchJob();
      toast.success(`${DOCUMENT_LABELS[slot]} attached`);
    } catch (error) {
      toast.error(getApiErrorMessage(error));
    } finally {
      setUploadingDocument(null);
    }
  };

  return (
    <div className="mx-auto max-w-2xl space-y-4 pb-8">
      <Button variant="ghost" onClick={() => navigate('/dashboard')} className="-ml-3 h-12 w-fit text-base">
        <ArrowLeft className="size-5" aria-hidden="true" />
        Back to jobs
      </Button>

      <header className="space-y-2">
        <StatusBadge tone={JOB_STATUS_TONE[job.status]} className="text-sm">
          {JOB_STATUS_LABELS[job.status] || job.status}
        </StatusBadge>
        <h1 className="text-2xl font-semibold tracking-tight">{job.name}</h1>
      </header>

      <JobContact job={job} />
      <CallSupervisorButton phone={job.supervisor_phone} />

      {job._partialError ? (
        <Card className="border-warning/30 bg-warning/10" padding="p-4">
          <p role="alert" className="mb-3 text-base text-warning">The job loaded, but its checklists did not. {getApiErrorMessage(job._partialError)}</p>
          <Button variant="outline" className="h-12 text-base" onClick={() => refetchJob()}>Try again</Button>
        </Card>
      ) : null}

      {canFinish && (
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
          <Link to={`/attendance?entry=${todayEntry.id}`}>Send report and check out</Link>
        </Button>
      )}
      {['check_in_open', 'blocked'].includes(todayEntry?.status) && (
        <Button asChild size="lg" className="h-14 w-full text-lg">
          <Link to={`/attendance?entry=${todayEntry.id}`}>{job.status === 'in_progress' ? 'Check in' : job.status === 'paused' ? 'Check in to resume work' : 'Check in and start work'}</Link>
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

      {canFinish && (
        <details className="rounded-xl border border-border bg-card p-4">
          <summary className="flex min-h-12 cursor-pointer items-center text-base font-semibold text-foreground">Hand over to customer</summary>
          <div className="mt-3 space-y-4">
            <p className="text-base text-muted-foreground">Only when all work is done and the customer has checked it. This closes the job.</p>
            <ul className="space-y-2" aria-label="Documents needed to hand over">
              {requiredCompletionDocuments.map((slot) => {
                const link = completionDocumentLink(job, slot);
                const uploading = uploadingDocument === slot;
                return (
                  <li key={slot} className="space-y-2 rounded-lg border border-border p-3">
                    <p className="text-base font-semibold text-foreground">{DOCUMENT_LABELS[slot]}</p>
                    <p className="text-base text-muted-foreground">{DOCUMENT_HELP[slot]}</p>
                    <p className={`text-base ${link ? 'text-success' : 'text-warning'}`}>{link ? 'Added' : 'Not added yet'}</p>
                    <div className="flex flex-wrap items-center gap-3">
                      <Button asChild variant="outline" className="h-12 text-base" disabled={uploading}>
                        <label className="cursor-pointer">
                          {uploading ? 'Uploading…' : link ? 'Replace file' : 'Add file'}
                          <input
                            type="file"
                            className="sr-only"
                            accept={slot === 'project_report' ? '.pdf,.jpg,.jpeg,.png,.doc,.docx,.xlsx' : '.pdf,.jpg,.jpeg,.png,.doc,.docx'}
                            disabled={uploading}
                            aria-label={`${link ? 'Replace' : 'Add'} ${DOCUMENT_LABELS[slot]}`}
                            onChange={(event) => handleCompletionDocumentUpload(slot, event)}
                          />
                        </label>
                      </Button>
                      {link && <a href={link} target="_blank" rel="noreferrer" className="text-base font-semibold text-primary underline-offset-4 hover:underline">See file</a>}
                    </div>
                  </li>
                );
              })}
            </ul>
            {!allCompletionDocumentsAttached && <p className="text-base text-muted-foreground">Add the documents above first.</p>}
            <Button
              className="h-14 w-full text-lg"
              onClick={() => { setFinishError(''); setConfirmFinish(true); }}
              disabled={finishing || !allCompletionDocumentsAttached}
            >
              Hand over to customer
            </Button>
          </div>
        </details>
      )}

      <details className="rounded-xl border border-border bg-card p-4">
        <summary className="flex min-h-12 cursor-pointer items-center text-base font-semibold text-foreground">More details</summary>
        <div className="mt-3 space-y-6">
          <JobDetails job={job} />
        </div>
      </details>

      <Dialog open={confirmFinish} onOpenChange={(open) => { setConfirmFinish(open); if (!open) setFinishError(''); }}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Hand over this job?</DialogTitle>
            <DialogDescription>
              The job will be closed and you cannot work on it again. Make sure all the work is done.
            </DialogDescription>
          </DialogHeader>
          {finishError && <p role="alert" className="text-base text-destructive">{finishError}</p>}
          <DialogFooter className="gap-2">
            <Button variant="outline" className="h-12 text-base" onClick={() => { setConfirmFinish(false); setFinishError(''); }} disabled={finishing}>
              No, go back
            </Button>
            <Button className="h-12 text-base" onClick={handleFinish} loading={finishing} loadingLabel="Handing over…">
              {finishError ? 'Try again' : 'Yes, hand over'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default JobDetailPage;
