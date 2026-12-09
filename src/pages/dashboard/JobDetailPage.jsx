import React from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import Button from '@components/common/Button';
import Loader from '@components/common/Loader';
import Card from '@components/common/Card';
import JobDetails, { JobContact } from '@components/dashboard/JobDetails';
import { useFinishJob, useJobDetail, useRoster, useStartJob } from '@hooks/useQueryHooks';
import { collapseRosterVisits, pickVisit } from '@utils/attendanceFlow';
import { useToast } from '@hooks/useToast';
import { JOB_STATUS_TONE } from '@utils/status';
import StatusBadge from '@components/common/StatusBadge';
import { Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@components/ui/dialog';
import BillingSection from '@components/dashboard/BillingSection';
import { useAuthStore } from '@store/authStore';
import { dashboardApi } from '@api/dashboardApi';
import {
  DOCUMENT_LABELS,
  closureDocuments,
  completionDocumentLink,
} from '@utils/jobDocuments';
import { getApiErrorMessage } from '../../api/apiErrors';
import { JOB_STATUS_LABELS } from '@utils/constants';

const todayISO = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

const JobDetailPage = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const toast = useToast();
  const { data: job, isLoading: jobLoading, error: jobError, refetch: refetchJob } = useJobDetail(id);
  const { mutateAsync: startJob, isPending: starting } = useStartJob(id);
  const { mutateAsync: finishJob, isPending: finishing } = useFinishJob(id);
  const { data: roster, error: rosterError, refetch: refetchRoster, isFetching: rosterFetching } = useRoster(todayISO());
  const todayEntry = pickVisit(collapseRosterVisits(roster?.entries || []), '', id);
  const [uploadingDocument, setUploadingDocument] = React.useState(null);
  const [confirmFinish, setConfirmFinish] = React.useState(false);
  const user = useAuthStore((s) => s.user);
  const isExternalIP = user?.is_internal === false;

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
  const canStart = job.status === 'created' || job.status === 'paused';
  const canFinish = job.status === 'in_progress';
  const startReady = !job._partialError && checklists.length > 0;
  // The first checklist not yet finished is the main button; older APIs without counts fall back to the first one.
  const nextChecklistId = (checklists.find((c) => c.total_count == null || c.done_count < c.total_count) || checklists[0])?.id;
  const requiredCompletionDocuments = closureDocuments(job.type);
  const allCompletionDocumentsAttached = requiredCompletionDocuments.every((slot) =>
    completionDocumentLink(job, slot),
  );

  const handleStart = async () => {
    try {
      await startJob({});
      toast.success(job.status === 'paused' ? 'Job resumed' : 'Job started');
    } catch (error) {
      toast.error(getApiErrorMessage(error));
    }
  };

  const handleFinish = async () => {
    try {
      await finishJob({});
      setConfirmFinish(false);
      toast.success('Job handed over');
    } catch (error) {
      // The backend names the missing closure document, so surface it verbatim.
      setConfirmFinish(false);
      toast.error(getApiErrorMessage(error));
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

  const startLabel = job.status === 'paused' ? 'Resume job' : 'Start job';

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

      {job._partialError ? (
        <Card className="border-warning/30 bg-warning/10" padding="p-4">
          <p role="alert" className="mb-3 text-base text-warning">The job loaded, but its checklists did not. {getApiErrorMessage(job._partialError)}</p>
          <Button variant="outline" className="h-12 text-base" onClick={() => refetchJob()}>Try again</Button>
        </Card>
      ) : null}

      {canStart && (
        <Card title="Next: start the job" padding="p-4">
          <div className="space-y-3">
            {!startReady && (
              <p className="text-base text-warning">
                {job._partialError ? 'Checklists did not load. Try again before starting.' : 'No checklist is added yet. Ask your supervisor to add one, then you can start.'}
              </p>
            )}
            <Button className="h-14 w-full text-lg" onClick={handleStart} disabled={starting || !startReady}>
              {starting ? 'Starting…' : startLabel}
            </Button>
          </div>
        </Card>
      )}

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
                    className="h-14 w-full justify-between text-lg"
                    onClick={() => navigate(`/dashboard/jobs/${job.id}/checklist/${checklist.id}`)}
                  >
                    <span className="truncate">{checklist.name}</span>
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
      {todayEntry?.status === 'check_in_open' && (
        <Button asChild size="lg" className="h-14 w-full text-lg">
          <Link to={`/attendance?entry=${todayEntry.id}`}>Check in</Link>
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
              onClick={() => setConfirmFinish(true)}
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
          {isExternalIP && <BillingSection job={job} />}
        </div>
      </details>

      <Dialog open={confirmFinish} onOpenChange={setConfirmFinish}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Hand over this job?</DialogTitle>
            <DialogDescription>
              The job will be closed and you cannot work on it again. Make sure all the work is done.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2">
            <Button variant="outline" className="h-12 text-base" onClick={() => setConfirmFinish(false)} disabled={finishing}>
              No, go back
            </Button>
            <Button className="h-12 text-base" onClick={handleFinish} loading={finishing} loadingLabel="Handing over…">
              Yes, hand over
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default JobDetailPage;
