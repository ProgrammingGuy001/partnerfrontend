import React from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import Button from '@components/common/Button';
import Loader from '@components/common/Loader';
import Card from '@components/common/Card';
import JobDetails from '@components/dashboard/JobDetails';
import { useFinishJob, useJobDetail, useRequestEndOtp, useRequestStartOtp, useStartJob } from '@hooks/useQueryHooks';
import { useToast } from '@hooks/useToast';
import { JOB_STATUS_LABELS } from '@utils/constants';
import { JOB_STATUS_TONE } from '@utils/status';
import { formatters } from '@utils/formatters';
import StatusBadge from '@components/common/StatusBadge';
import { ArrowLeft } from 'lucide-react';
import BillingSection from '@components/dashboard/BillingSection';
import { useAuthStore } from '@store/authStore';
import { dashboardApi } from '@api/dashboardApi';
import {
  DOCUMENT_LABELS,
  closureDocuments,
  completionDocumentLink,
} from '@utils/jobDocuments';
import { getApiErrorMessage, getApiFieldErrors } from '../../api/apiErrors';

const JobDetailPage = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const toast = useToast();
  const { data: job, isLoading: jobLoading, error: jobError, refetch: refetchJob } = useJobDetail(id);
  const [otp, setOtp] = React.useState('');
  const [otpSent, setOtpSent] = React.useState(false);
  const { mutateAsync: requestStartOtp, isPending: otpSending } = useRequestStartOtp(id);
  const { mutateAsync: startJob, isPending: starting } = useStartJob(id);
  const [endOtp, setEndOtp] = React.useState('');
  const [endOtpSent, setEndOtpSent] = React.useState(false);
  const { mutateAsync: requestEndOtp, isPending: endOtpSending } = useRequestEndOtp(id);
  const { mutateAsync: finishJob, isPending: finishing } = useFinishJob(id);
  const [uploadingDocument, setUploadingDocument] = React.useState(null);
  const [startFieldErrors, setStartFieldErrors] = React.useState({});
  const [finishFieldErrors, setFinishFieldErrors] = React.useState({});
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
        <Loader size="lg" text="Loading job details..." />
      </div>
    );
  }

  if (jobError && jobError.status !== 404) {
    return (
      <div className="py-12 text-center">
        <h2 className="mb-2 text-2xl font-bold text-foreground">Could not load job</h2>
        <p className="mb-4 text-sm text-destructive">{getApiErrorMessage(jobError)}</p>
        <Button variant="primary" onClick={() => refetchJob()}>Retry</Button>
      </div>
    );
  }

  if (!job) {
    return (
      <div className="text-center py-12">
        <h2 className="text-2xl font-bold text-foreground mb-4">
          Job Not Found
        </h2>
        <Button variant="primary" onClick={() => navigate('/dashboard')}>
          Back to Dashboard
        </Button>
      </div>
    );
  }

  const checklists = Array.isArray(job.checklists) ? job.checklists : [];
  const canStart = job.status === 'created' || job.status === 'paused';
  const canFinish = job.status === 'in_progress';
  const startReady = !job._partialError && checklists.length > 0;
  const needsOtp = Boolean(job.customer_phone);
  const requiredCompletionDocuments = closureDocuments(job.type);
  const allCompletionDocumentsAttached = requiredCompletionDocuments.every((slot) =>
    completionDocumentLink(job, slot),
  );

  const handleSendOtp = async () => {
    try {
      await requestStartOtp();
      setOtpSent(true);
      toast.success(`OTP sent to the customer on ${job.customer_phone}`);
    } catch (error) {
      toast.error(getApiErrorMessage(error));
    }
  };

  const handleStart = async () => {
    try {
      setStartFieldErrors({});
      await startJob({ otp: needsOtp ? otp.trim() : undefined });
      setOtp('');
      setOtpSent(false);
      toast.success(job.status === 'paused' ? 'Job resumed' : 'Job started');
    } catch (error) {
      setStartFieldErrors(getApiFieldErrors(error));
      toast.error(getApiErrorMessage(error));
    }
  };


  const handleSendEndOtp = async () => {
    try {
      await requestEndOtp();
      setEndOtpSent(true);
      toast.success(`OTP sent to the customer on ${job.customer_phone}`);
    } catch (error) {
      toast.error(getApiErrorMessage(error));
    }
  };

  const handleFinish = async () => {
    try {
      setFinishFieldErrors({});
      await finishJob({ otp: needsOtp ? endOtp.trim() : undefined });
      setEndOtp('');
      setEndOtpSent(false);
      toast.success('Job completed');
    } catch (error) {
      // The backend names the missing closure document, so surface it verbatim.
      setFinishFieldErrors(getApiFieldErrors(error));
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

  return (
    <div className="mx-auto max-w-5xl space-y-5">
      <Button
        variant="ghost"
        onClick={() => navigate('/dashboard')}
        className="-ml-3 h-11 w-fit sm:h-9"
      >
        <ArrowLeft className="size-4" />
        Back to jobs
      </Button>

      <header className="space-y-2">
        <div className="flex flex-wrap gap-2">
          <StatusBadge tone={JOB_STATUS_TONE[job.status]}>
            {JOB_STATUS_LABELS[job.status] || job.status}
          </StatusBadge>
          {job.type && <StatusBadge className="capitalize">{job.type.replaceAll('_', ' ')}</StatusBadge>}
        </div>
        <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">{job.name}</h1>
        <p className="text-sm text-muted-foreground">
          <span className="font-mono tabular-nums">#{job.id}</span>
          {job.delivery_date && <> · Due <span className="font-mono tabular-nums">{formatters.date(job.delivery_date)}</span></>}
        </p>
      </header>

      {job._partialError ? (
        <Card className="border-warning/30 bg-warning/10" padding="p-4">
          <p role="alert" className="text-sm text-warning">Job details loaded, but checklists are unavailable. {getApiErrorMessage(job._partialError)}</p>
          <Button variant="outline" onClick={() => refetchJob()}>Try again</Button>
        </Card>
      ) : null}

      <div className={`grid grid-cols-1 gap-6 items-start ${isExternalIP ? 'xl:grid-cols-[1.25fr_1fr]' : ''}`}>
        <div className="space-y-6">
          {canFinish && (
            <Card title="Your next step">
              <p className="mb-4 text-sm text-muted-foreground">At the site? Check in, work through your checklists below, then add your report and check out when leaving.</p>
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-4">
                <Button className="h-12 w-full text-base sm:h-9 sm:w-auto sm:text-sm" onClick={() => navigate(`/attendance?job=${job.id}`)}>Open today’s visit</Button>
                <a href="#job-checklists" className="py-3 text-center text-sm font-semibold text-primary underline-offset-4 hover:underline">Open checklists</a>
              </div>
            </Card>
          )}
          {canStart && (
            <Card title={job.status === 'paused' ? 'Resume this job' : 'Start this job'}>
              <div className="space-y-3">
                {!startReady && <p className="text-sm text-warning">{job._partialError ? 'Checklists could not be loaded. Try again before starting.' : 'Your supervisor needs to attach a checklist before you can start this job.'}</p>}
                <p className="text-sm text-muted-foreground">
                  {needsOtp
                    ? 'Send the customer a one-time code and enter it here to go on site.'
                    : 'No customer phone is on file, so this job starts without an OTP.'}
                </p>
                {needsOtp ? (
                  <>
                    <div className="flex flex-col gap-3 sm:flex-row">
                      <input
                        value={otp}
                        onChange={(event) => setOtp(event.target.value.replace(/\D/g, ''))}
                        inputMode="numeric"
                        placeholder="6-digit customer code"
                        aria-label="Customer start code"
                        maxLength={6}
                        autoComplete="one-time-code"
                        className="h-11 w-full rounded-lg border border-input bg-card px-3 font-mono text-base tracking-widest text-foreground sm:h-9 sm:max-w-48 sm:text-sm"
                        aria-invalid={Boolean(startFieldErrors.otp)}
                      />
                      <Button type="button" variant="secondary" className="h-11 sm:h-9" onClick={handleSendOtp} disabled={otpSending || !startReady}>
                        {otpSending ? 'Sending…' : otpSent ? 'Resend OTP' : 'Send OTP'}
                      </Button>
                      <Button type="button" className="h-12 text-base sm:h-9 sm:text-sm" onClick={handleStart} disabled={starting || !startReady || otp.trim().length !== 6}>
                        {starting ? 'Starting…' : job.status === 'paused' ? 'Resume job' : 'Start job'}
                      </Button>
                    </div>
                    {startFieldErrors.otp ? <p className="text-xs text-destructive">{startFieldErrors.otp}</p> : null}
                  </>
                ) : (
                  <Button type="button" className="h-12 w-full text-base sm:h-9 sm:w-auto sm:text-sm" onClick={handleStart} disabled={starting || !startReady}>
                    {starting ? 'Starting…' : job.status === 'paused' ? 'Resume job' : 'Start job'}
                  </Button>
                )}
              </div>
            </Card>
          )}


          <JobDetails job={job} />

          <section id="job-checklists">
          <Card
            title="Checklists"
            headerRight={(
              <span className="text-xs text-muted-foreground">
                {checklists.length} linked
              </span>
            )}
          >
            {checklists.length > 0 ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {checklists.map((checklist) => (
                  <Button
                    variant="outline"
                    size="sm"
                    key={checklist.id}
                    type="button"
                    onClick={() => {
                      navigate(`/dashboard/jobs/${job.id}/checklist/${checklist.id}`);
                    }}
                    className="justify-between"
                  >
                    <span className="truncate">{checklist.name}</span>
                    <span className="dashboard-filter-count">
                      Open
                    </span>
                  </Button>
                ))}
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">
                {job._partialError ? 'Checklists could not be loaded. Try again above.' : 'No checklists are attached yet. Ask your supervisor to add them.'}
              </p>
            )}
          </Card>
          </section>

          {canFinish && (
            <details className="rounded-xl border border-border bg-card p-4">
              <summary className="cursor-pointer font-semibold text-foreground">Finish the whole job</summary>
              <Card title="Final job completion" className="mt-4">
                <p className="mb-4 text-sm text-muted-foreground">Use this only when all work is finished. Your supervisor must approve every checklist item, and all completion documents must be attached. For the end of a daily visit, use check out above.</p>
              <div className="space-y-3">
                <p className="text-sm text-muted-foreground">
                  {needsOtp
                    ? 'Send the customer a one-time code and enter it here to close the job.'
                    : 'No customer phone is on file, so this job closes without an OTP.'}
                </p>
                <div className="rounded-lg border border-border bg-background p-4">
                  <p className="text-sm font-semibold text-muted-foreground">Required before completion</p>
                  <ul className="mt-3 grid gap-2" aria-label="Required completion documents">
                    {requiredCompletionDocuments.map((slot) => {
                      const link = completionDocumentLink(job, slot);
                      const uploading = uploadingDocument === slot;
                      return (
                        <li key={slot} className="flex flex-col gap-3 rounded-lg border border-border bg-card p-3 sm:flex-row sm:items-center">
                          <span
                            className={`h-2.5 w-2.5 shrink-0 rounded-full ${link ? 'bg-success' : 'bg-warning'}`}
                            aria-hidden="true"
                          />
                          <span className="min-w-0 flex-1">
                            <span className="block text-sm font-semibold text-foreground">
                              {DOCUMENT_LABELS[slot]}
                            </span>
                            <span className={`block text-xs ${link ? 'text-success' : 'text-muted-foreground'}`}>
                              {link ? 'Attached and ready' : 'Upload required'}
                            </span>
                          </span>
                          <span className="flex items-center gap-2">
                            {link && (
                              <a
                                href={link}
                                target="_blank"
                                rel="noreferrer"
                                className="text-xs font-semibold text-primary hover:underline"
                              >
                                View
                              </a>
                            )}
                            <label
                              className={`inline-flex h-9 cursor-pointer items-center rounded-md border border-border px-3 text-xs font-semibold text-foreground transition-colors hover:bg-accent ${uploading ? 'pointer-events-none opacity-60' : ''}`}
                            >
                              {uploading ? 'Uploading…' : link ? 'Replace' : 'Upload'}
                              <input
                                type="file"
                                className="sr-only"
                                accept={slot === 'project_report' ? '.pdf,.jpg,.jpeg,.png,.doc,.docx,.xlsx' : '.pdf,.jpg,.jpeg,.png,.doc,.docx'}
                                disabled={uploading}
                                aria-label={`${link ? 'Replace' : 'Upload'} ${DOCUMENT_LABELS[slot]}`}
                                onChange={(event) => handleCompletionDocumentUpload(slot, event)}
                              />
                            </label>
                          </span>
                        </li>
                      );
                    })}
                  </ul>
                </div>
                {!allCompletionDocumentsAttached && <p className="text-sm text-muted-foreground">Attach the documents above before requesting the customer code.</p>}
                {needsOtp ? (
                  <>
                    <div className="flex flex-col gap-3 sm:flex-row">
                      <input
                        value={endOtp}
                        onChange={(event) => setEndOtp(event.target.value.replace(/\D/g, ''))}
                        inputMode="numeric"
                        placeholder="6-digit customer code"
                        aria-label="Customer completion code"
                        maxLength={6}
                        autoComplete="one-time-code"
                        className="h-11 w-full rounded-lg border border-input bg-card px-3 font-mono text-base tracking-widest text-foreground sm:h-9 sm:max-w-48 sm:text-sm"
                        aria-invalid={Boolean(finishFieldErrors.otp)}
                      />
                      <Button type="button" variant="secondary" className="h-11 sm:h-9" onClick={handleSendEndOtp} disabled={endOtpSending || !allCompletionDocumentsAttached || Boolean(uploadingDocument)}>
                        {endOtpSending ? 'Sending…' : endOtpSent ? 'Resend OTP' : 'Send OTP'}
                      </Button>
                      <Button type="button" onClick={handleFinish} disabled={finishing || !allCompletionDocumentsAttached || endOtp.trim().length !== 6}>
                        {finishing ? 'Completing…' : 'Complete job'}
                      </Button>
                    </div>
                    {finishFieldErrors.otp ? <p className="text-xs text-destructive">{finishFieldErrors.otp}</p> : null}
                  </>
                ) : (
                  <Button type="button" onClick={handleFinish} disabled={finishing || !allCompletionDocumentsAttached}>
                    {finishing ? 'Completing…' : 'Complete job'}
                  </Button>
                )}
              </div>
              </Card>
            </details>
          )}

        </div>

        {isExternalIP && (
          <div className="space-y-6">
            <BillingSection job={job} />
          </div>
        )}
      </div>
    </div>
  );
};

export default JobDetailPage;
