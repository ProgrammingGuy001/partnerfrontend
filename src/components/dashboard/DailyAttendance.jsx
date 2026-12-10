// Check-in and check-out as a guided flow, one question per screen:
//   check in : live selfie (camera only) -> location + notes (then it sends)
//   check out: site photo -> report (optional) -> location + notes (then it sends)
// Closing the job is the supervisor's; the report here is the daily one, never required.
// Everything entered stays in state until the server accepts it, so a failed
// send never costs the user their photo or report.
import { Link } from 'react-router-dom';
import React, { useEffect, useRef, useState } from 'react';
import Card from '@components/common/Card';
import Button from '@components/common/Button';
import StatusBadge from '@components/common/StatusBadge';
import Modal from '@components/common/Modal';
import { Input } from '@components/ui/input';
import { useAttendance, useJobs, useRecordAttendance, useRoster } from '@hooks/useQueryHooks';
import { dashboardApi } from '@api/dashboardApi';
import { useToast } from '@hooks/useToast';
import { useProgressPhotos } from '@hooks/useProgressPhotos';
import { formatters } from '@utils/formatters';
import { compressImageFile } from '@utils/image';
import { collapseRosterVisits, pickVisit, visitAttendanceType, visitCanRecord } from '@utils/attendanceFlow';
import { emptyReport, hasAccomplishment, normalizeReport } from '@utils/dailyReport';
import { checkOutReportLabel, filesDailyInstallationReport } from '@utils/jobDocuments';
import { rosterStatusLabel, ROSTER_STATUS_TONE } from '@utils/status';
import { Camera, CircleCheck, CloudOff, MapPin } from 'lucide-react';
import DailyReportForm from './DailyReportForm';
import CallSupervisorButton from './CallSupervisorButton';
import SelfieCamera from './SelfieCamera';
import { add as queueEntry, isNetworkFailure } from '@utils/outbox';
import { useOutbox } from '@hooks/useOutbox';
import { loadPhotoDraft, savePhotoDraft, clearPhotoDraft } from '../../utils/photoDraft';
import { getApiErrorMessage, getApiFieldErrors } from '../../api/apiErrors';

const readPosition = (options) => new Promise((resolve, reject) =>
  navigator.geolocation.getCurrentPosition(resolve, reject, options));

// A GPS-only fix routinely times out indoors on Android. Fall back to network
// location instead of telling the user to grant a permission they already granted.
const getPosition = async () => {
  if (!navigator.geolocation) throw { code: 0 };
  try {
    return await readPosition({ timeout: 10000, enableHighAccuracy: true, maximumAge: 60000 });
  } catch (err) {
    if (err?.code === 1) throw err; // PERMISSION_DENIED: a retry cannot help
    return readPosition({ timeout: 15000, enableHighAccuracy: false, maximumAge: 120000 });
  }
};

const isIOS = () => typeof navigator !== 'undefined'
  && (/iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1));

const locationErrorMessage = (err) => {
  if (err?.code === 0) return 'This browser cannot share your location. Open this page in Chrome, then try again.';
  if (err?.code === 1 && isIOS()) return 'Location is turned off for this site. Open Settings, tap Privacy & Security, then Location Services. Turn it on, tap Safari Websites, choose While Using the App, then tap Try again.';
  if (err?.code === 1) return 'Location is turned off for this site. Tap the icon left of the web address (it looks like two sliders), tap Permissions, turn on Location, then tap Try again.';
  return 'We could not find your location. Turn on Location (GPS) in your phone settings, go near a window or outside, then tap Try again.';
};

const localISO = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const todayISO = () => localISO(new Date());
const nextSundayISO = () => {
  const d = new Date();
  d.setDate(d.getDate() + ((7 - d.getDay()) % 7 || 7));
  return localISO(d);
};

const UNCONFIRMED = "We could not confirm it was sent. Check 'Your recent check-ins' below, then try again if it is missing.";
const MAX_ATTENDANCE_PHOTO_BYTES = 5 * 1024 * 1024;
const MAX_REPORT_FILE_BYTES = 10 * 1024 * 1024;
const big = 'h-12 w-full text-base';
const MAX_NOTES = 500;
const textareaClass = 'w-full min-h-12 rounded-md border border-input bg-background px-3 py-3 text-base outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50';

const Message = ({ tone = 'destructive', children }) => (
  <p role="alert" className={`rounded-lg border p-3 text-base ${tone === 'destructive' ? 'border-destructive/30 bg-destructive/10 text-destructive' : 'border-warning/30 bg-warning/10 text-warning'}`}>{children}</p>
);

const DailyAttendance = ({ initialRosterEntryId = '', initialJobId = '' }) => {
  const toast = useToast();
  const photoInputRef = useRef(null);
  const [photoFile, setPhotoFile] = useState(null);
  const [photoPreview, setPhotoPreview] = useState(null);
  const [locating, setLocating] = useState(false);
  // Typed text (sessionStorage) and the site photo (IndexedDB) survive a reload.
  // The flow restarts at the photo step with both waiting.
  const draftKey = `attendance-draft:${initialRosterEntryId || initialJobId || 'general'}`;
  const [draft] = useState(() => {
    try { return JSON.parse(sessionStorage.getItem(draftKey)) || {}; } catch { return {}; }
  });
  const [generalType, setGeneralType] = useState(draft.generalType || 'check_in');
  const [selectedVisitId, setSelectedVisitId] = useState(draft.selectedVisitId ?? null);
  const [stepIndex, setStepIndex] = useState(0);
  const [reportData, setReportData] = useState(() => (draft.reportData ? { ...emptyReport(), ...draft.reportData } : emptyReport()));
  const [notes, setNotes] = useState(draft.notes || '');
  const [verifying, setVerifying] = useState(false);
  const [unconfirmed, setUnconfirmed] = useState(false);
  const progressPhotos = useProgressPhotos();
  const [reportFile, setReportFile] = useState(null);
  const [done, setDone] = useState(null);
  const [formError, setFormError] = useState('');
  const [locationError, setLocationError] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});
  const [sundayBlocked, setSundayBlocked] = useState(false);
  const [sundayRequest, setSundayRequest] = useState(null);
  const [sundayReason, setSundayReason] = useState('');
  const [sundaySubmitting, setSundaySubmitting] = useState(false);
  const [sundayModalVisible, setSundayModalVisible] = useState(false);
  const [sundayRequests, setSundayRequests] = useState([]);
  const [requestDate, setRequestDate] = useState(nextSundayISO());
  const [sundayError, setSundayError] = useState('');

  const { data: attendance = { records: [], missing_reports: [] }, isLoading, error: attendanceError, refetch: refetchAttendance } = useAttendance();
  const { data: jobs = [] } = useJobs();
  const { data: roster = { entries: [] }, isLoading: rosterLoading, error: rosterError, refetch: refetchRoster } = useRoster(todayISO());
  const records = attendance.records || [];
  const overdueReports = (attendance.missing_reports || []).filter((item) => item.status === 'overdue');
  const rosterVisits = collapseRosterVisits(roster.entries || []);
  const jobName = (id) => {
    if (!id) return 'Day without a job';
    const job = jobs.find((j) => j.id === id);
    return job?.customer_name || job?.name || `Job #${id}`;
  };
  const { mutateAsync: record, isPending } = useRecordAttendance();
  const outbox = useOutbox('attendance');
  const [flushing, setFlushing] = useState(false);

  const hasLink = Boolean(initialRosterEntryId || initialJobId);
  const suggestedEntry = pickVisit(rosterVisits, initialRosterEntryId, initialJobId);
  // With a link, or exactly one visit today, there is nothing to choose.
  const autoChosen = hasLink || rosterVisits.length === 1;
  const rosterEntryId = selectedVisitId ?? (autoChosen ? String(suggestedEntry?.id || '') : null);
  const choosing = rosterEntryId === null && !rosterLoading;
  const selectedEntry = rosterVisits.find((entry) => String(entry.id) === rosterEntryId);
  const requestedVisitMissing = !selectedEntry && (Boolean(rosterEntryId) || (hasLink && !rosterLoading && !suggestedEntry && selectedVisitId === null));
  const visitBlocked = (selectedEntry && !visitCanRecord(selectedEntry)) || requestedVisitMissing;
  const attendanceType = selectedEntry ? visitAttendanceType(selectedEntry) : generalType;
  const reportLabel = checkOutReportLabel(selectedEntry?.job?.type);
  const inlineReport = Boolean(selectedEntry) && filesDailyInstallationReport(selectedEntry.job?.type);
  // Check-in is a selfie; check-out photographs the site.
  const selfie = attendanceType === 'check_in';
  // The report is optional, and a check-out without a job has none to file.
  const sendingReport = attendanceType === 'check_out' && Boolean(selectedEntry)
    && (inlineReport ? hasAccomplishment(reportData) : Boolean(reportFile));
  const steps = attendanceType === 'check_out' && selectedEntry ? ['photo', 'report', 'location'] : ['photo', 'location'];
  const step = steps[stepIndex];
  const jobId = selectedEntry ? String(selectedEntry.job_id) : '';
  // The server needs a location label; the job already knows it, so nobody types it.
  const manualLocation = selectedEntry?.job?.service_location || selectedEntry?.job?.customer_city || selectedEntry?.job?.name || 'On site';
  const verb = attendanceType === 'check_in' ? 'check in' : 'check out';

  const hasDraft = JSON.stringify(reportData) !== JSON.stringify(emptyReport()) || Boolean(notes.trim());
  const unsaved = !done && (hasDraft || Boolean(photoFile || reportFile));

  useEffect(() => {
    if (done) return;
    if (hasDraft || selectedVisitId !== null) {
      sessionStorage.setItem(draftKey, JSON.stringify({ reportData, notes, selectedVisitId, generalType }));
    } else {
      sessionStorage.removeItem(draftKey);
    }
  }, [done, hasDraft, reportData, notes, selectedVisitId, generalType, draftKey]);

  useEffect(() => {
    if (!unsaved) return undefined;
    const warn = (event) => { event.preventDefault(); event.returnValue = ''; };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [unsaved]);

  useEffect(() => () => { if (photoPreview) URL.revokeObjectURL(photoPreview); }, [photoPreview]);

  useEffect(() => {
    let live = true;
    loadPhotoDraft(draftKey).then((file) => {
      if (!live || !file) return;
      setPhotoFile((current) => current || file);
      setPhotoPreview((current) => current || URL.createObjectURL(file));
    });
    return () => { live = false; };
  }, [draftKey]);

  useEffect(() => { if (done) clearPhotoDraft(draftKey); }, [done, draftKey]);

  useEffect(() => {
    if (new Date().getDay() !== 0) return;
    dashboardApi.getSundayRequests()
      .then((existing) => {
        const requests = existing || [];
        const today = requests.find((request) => request.request_date === todayISO()) || null;
        setSundayRequests(requests);
        setSundayRequest(today);
        setSundayBlocked(!today || today.status !== 'approved');
      })
      .catch((error) => setSundayError(getApiErrorMessage(error)));
  }, []);

  const fetchSundayRequests = async () => {
    try {
      const requests = (await dashboardApi.getSundayRequests()) || [];
      const today = requests.find((request) => request.request_date === todayISO()) || null;
      setSundayRequests(requests);
      setSundayError('');
      setSundayRequest(today);
      if (new Date().getDay() === 0) setSundayBlocked(!today || today.status !== 'approved');
    } catch (error) {
      setSundayError(getApiErrorMessage(error));
    }
  };

  const resetFlow = () => {
    clearPhotoDraft(draftKey);
    setPhotoFile(null);
    setPhotoPreview(null);
    setReportFile(null);
    setReportData(emptyReport());
    setNotes('');
    progressPhotos.reset();
    setStepIndex(0);
    setFormError('');
    setLocationError('');
    setFieldErrors({});
    setUnconfirmed(false);
  };

  const choose = (id, type) => {
    resetFlow();
    if (type) setGeneralType(type);
    setSelectedVisitId(id);
  };

  const keepPhoto = (file) => {
    if (file.size > MAX_ATTENDANCE_PHOTO_BYTES) {
      setFieldErrors({ photo: 'That photo is too big. Take the photo again.' });
      return;
    }
    setFieldErrors({});
    setPhotoFile(file);
    setPhotoPreview(URL.createObjectURL(file));
    savePhotoDraft(draftKey, file);
  };

  const handlePhoto = async (event) => {
    const picked = event.target.files?.[0];
    event.target.value = '';
    if (picked) keepPhoto(await compressImageFile(picked));
  };

  // A retaken selfie reopens the camera.
  const retakeSelfie = () => {
    clearPhotoDraft(draftKey);
    setPhotoFile(null);
    setPhotoPreview(null);
  };

  const handleReportFile = async (event) => {
    const picked = event.target.files?.[0];
    if (!picked) return; // picker cancelled: keep the file already chosen
    const file = await compressImageFile(picked);
    if (file?.size > MAX_REPORT_FILE_BYTES) {
      setReportFile(null);
      event.target.value = '';
      setFieldErrors({ report_file: `That file is too big. Choose a file under 10 MB.` });
      return;
    }
    setFieldErrors({});
    setReportFile(file);
  };

  const next = () => {
    if (step === 'photo' && !photoFile) return setFieldErrors({ photo: selfie ? 'Take a selfie to continue.' : 'Take a photo of the site to continue.' });
    // Photos only go out inside a filled report; say so rather than dropping them.
    if (step === 'report' && inlineReport && progressPhotos.files.length && !hasAccomplishment(reportData)) {
      return setFieldErrors({ report_data: 'Write what you finished today, or remove the photos.' });
    }
    setFieldErrors({});
    setStepIndex((index) => index + 1);
  };

  const finishSuccess = (result) => {
    sessionStorage.removeItem(draftKey);
    if (result?.status === 'pending_approval') {
      setDone({ kind: 'pending', message: result.message });
    } else {
      const wasWorking = selectedEntry?.job?.status === 'in_progress';
      const started = attendanceType === 'check_in' && !wasWorking && result?.job_status === 'in_progress';
      setDone({
        kind: attendanceType,
        time: new Date(),
        warnings: result?.warnings || (result?.warning ? [result.warning] : []),
        jobId,
        withReport: sendingReport,
        jobNote: started ? (selectedEntry?.job?.status === 'paused' ? 'Job resumed.' : 'Job started.') : '',
      });
    }
    resetFlow();
  };

  // A timed-out send may still have reached the server. Look before letting anyone resend.
  const confirmSent = async (lastRecordId) => {
    setVerifying(true);
    try {
      const [, fresh] = await Promise.all([refetchRoster(), refetchAttendance()]);
      const saved = !fresh.isError && (fresh.data?.records || []).some((r) => r.id > lastRecordId && r.attendance_type === attendanceType);
      if (saved) return finishSuccess();
      setFormError(UNCONFIRMED);
    } catch {
      setFormError(UNCONFIRMED);
    } finally {
      setVerifying(false);
    }
    setUnconfirmed(true);
  };

  const handleSubmit = async () => {
    if (isPending || locating || verifying) return;
    const lastRecordId = Math.max(0, ...records.map((r) => r.id || 0));
    setUnconfirmed(false);
    setFormError('');
    setLocationError('');
    setLocating(true);
    let position;
    try {
      position = await getPosition();
    } catch (err) {
      setLocationError(locationErrorMessage(err));
      return;
    } finally {
      setLocating(false);
    }

    const submission = {
        jobId,
        rosterEntryId: rosterEntryId || '',
        latitude: position.coords.latitude,
        longitude: position.coords.longitude,
        manualLocation,
        photoFile,
        attendanceType,
        reportFile: sendingReport && !inlineReport ? reportFile : null,
        reportData: sendingReport && inlineReport ? normalizeReport(reportData) : undefined,
        progressPhotos: sendingReport && inlineReport ? progressPhotos.files : [],
        sundayReason: sundayReason.trim() || undefined,
        notes: notes.trim() || undefined,
    };
    try {
      const result = await record(submission);
      // Sunday: filed for approval instead of recorded (HTTP 202 counts as success to axios).
      if (result?.status === 'pending_approval') {
        setSundayReason('');
        setSundayBlocked(true);
        await fetchSundayRequests();
      }
      finishSuccess(result);
    } catch (err) {
      if (isNetworkFailure(err)) {
        try {
          await queueEntry({ kind: 'attendance', ...submission });
          setDone({ kind: 'queued', attendanceType });
          return resetFlow();
        } catch { /* could not save on the phone either: fall through to the plain error */ }
      }
      if (err?.uncertain) return confirmSent(lastRecordId);
      // 409 = request already waiting on the superadmin, 403 = rejected one.
      if ((err.status === 403 || err.status === 409) && /sunday/i.test(err.message || '')) {
        setSundayBlocked(true);
        await fetchSundayRequests();
      }
      setFormError(getApiErrorMessage(err));
      setFieldErrors(getApiFieldErrors(err));
    }
  };

  const submitSundayRequest = async (isModal = false) => {
    const selectedDate = isModal ? requestDate : todayISO();
    setSundaySubmitting(true);
    try {
      const created = await dashboardApi.createSundayRequest({ requestDate: selectedDate, reason: sundayReason });
      setSundayRequests((current) => [created, ...current.filter((request) => request.id !== created.id)]);
      if (selectedDate === todayISO()) {
        setSundayRequest(created);
        setSundayBlocked(created.status !== 'approved');
      }
      setSundayReason('');
      toast.success('Request sent for approval');
    } catch (err) {
      toast.error(getApiErrorMessage(err));
    } finally {
      setSundaySubmitting(false);
    }
  };

  const selectedSundayRequest = sundayRequests.find((request) => request.request_date === requestDate);

  const sundayPanel = sundayBlocked && (
    <div className="space-y-3 rounded-lg border border-destructive/40 p-4">
      <p className="text-base font-semibold text-destructive">Sunday work needs approval</p>
      {sundayRequest ? (
        <p className="text-base text-muted-foreground">
          {sundayRequest.status === 'pending' ? 'Your request for today is waiting for approval.' : `Your request for today was ${sundayRequest.status}.`}
        </p>
      ) : (
        <>
          <p className="text-base text-muted-foreground">Send a request for today. Your supervisor will approve it.</p>
          <Input value={sundayReason} onChange={(event) => setSundayReason(event.target.value)} placeholder="Reason (optional)" maxLength={500} aria-label="Reason" className="h-12 text-base md:text-base" />
          <Button disabled={sundaySubmitting} onClick={() => submitSundayRequest()} className={big}>
            {sundaySubmitting ? 'Sending…' : 'Ask to work today'}
          </Button>
        </>
      )}
    </div>
  );

  // ---- screens ----
  let body;
  if (done?.kind === 'queued') {
    body = (
      <div className="space-y-5 text-center" role="status">
        <CloudOff className="mx-auto size-16 text-warning" aria-hidden="true" />
        <h2 className="text-2xl font-bold">Saved on this phone</h2>
        <p className="text-base text-muted-foreground">
          {done.attendanceType === 'check_out' ? 'Your check-out is saved on this phone. It will be sent when the internet is back.' : 'Your check-in is saved on this phone. It will be sent when the internet is back.'}
        </p>
        <Button asChild className={big}><Link to="/dashboard">Back to home</Link></Button>
      </div>
    );
  } else if (done) {
    body = (
      <div className="space-y-5 text-center" role="status">
        <CircleCheck className="mx-auto size-16 text-success" aria-hidden="true" />
        <h2 className="text-2xl font-bold">
          {done.kind === 'pending' ? 'Request sent' : done.kind === 'check_in' ? `You are checked in at ${formatters.time(done.time)}` : `You are checked out at ${formatters.time(done.time)}`}
        </h2>
        <p className="text-base text-muted-foreground">
          {done.kind === 'pending' ? (done.message || 'Your photo and location were saved. Your supervisor will approve it.') : done.withReport ? 'Your report was sent.' : 'Your photo and location were saved.'}
        </p>
        {done.warnings?.map((warning) => <Message key={warning} tone="warning">{warning}</Message>)}
        {done.jobNote && <p className="text-base font-semibold text-foreground">{done.jobNote}</p>}
        {done.kind === 'check_in' && done.jobId && <Button asChild className={big}><Link to={`/dashboard/jobs/${done.jobId}`}>Open job</Link></Button>}
        <Button asChild variant={done.kind === 'check_in' && done.jobId ? 'outline' : 'primary'} className={big}><Link to="/dashboard">Back to home</Link></Button>
      </div>
    );
  } else if (rosterLoading) {
    body = <p role="status" className="py-8 text-center text-base text-muted-foreground">Loading today&apos;s work…</p>;
  } else if (rosterError && rosterVisits.length === 0) {
    body = (
      <div className="space-y-3">
        <Message>{getApiErrorMessage(rosterError)} Your schedule did not load.</Message>
        <Button onClick={() => refetchRoster()} className={big}>Try again</Button>
      </div>
    );
  } else if (choosing) {
    body = (
      <div className="space-y-3">
        <h2 className="text-xl font-bold">{rosterVisits.length ? 'Which job are you at?' : 'No job on your schedule today'}</h2>
        {rosterVisits.map((entry) => (
          <Button key={entry.id} variant="outline" onClick={() => choose(String(entry.id))} className="h-auto min-h-12 w-full flex-col items-start gap-1 whitespace-normal py-3 text-left text-base">
            <span className="font-semibold">{entry.job.name}</span>
            <span className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
              {entry.slot_start}–{entry.span_end}
              <StatusBadge tone={ROSTER_STATUS_TONE[entry.status]}>{rosterStatusLabel(entry)}</StatusBadge>
            </span>
          </Button>
        ))}
        <p className="pt-2 text-base text-muted-foreground">Not for a job?</p>
        <Button variant="secondary" onClick={() => choose('', 'check_in')} className={big}>Check in without a job</Button>
        <Button variant="secondary" onClick={() => choose('', 'check_out')} className={big}>Check out without a job</Button>
      </div>
    );
  } else if (visitBlocked) {
    body = (
      <div role="status" className="space-y-3">
        <h2 className="text-xl font-bold">You cannot {verb} yet</h2>
        <p className="text-base">
          {requestedVisitMissing ? 'This job is not on your schedule for today. Ask your supervisor.'
            : selectedEntry.status === 'scheduled' ? `Check in opens at ${selectedEntry.slot_start}.`
            : ['completed', 'auto_closed'].includes(selectedEntry.status) ? 'This job is done for today. There is nothing more to do.'
            : 'Check in is closed for this job. Ask your supervisor.'}
        </p>
        {selectedEntry && <Button asChild variant="outline" className={big}><Link to={`/dashboard/jobs/${jobId}`}>Open this job</Link></Button>}
        <CallSupervisorButton phone={selectedEntry?.job?.supervisor_phone} className={big} />
        <Button variant="secondary" onClick={() => refetchRoster()} className={big}>Try again</Button>
        <Button asChild variant="ghost" className={big}><Link to="/dashboard">Back to home</Link></Button>
      </div>
    );
  } else {
    const title = {
      photo: selfie ? 'Take a selfie' : 'Take a photo of the site before you leave',
      report: inlineReport ? 'Tell us about today’s work (optional)' : `Add your ${reportLabel} (optional)`,
      location: 'Allow location so we know you are on site',
    }[step];
    const last = step === 'location';
    body = (
      <div className="space-y-5">
        <div>
          <p className="text-sm font-semibold text-muted-foreground">
            {`Step ${stepIndex + 1} of ${steps.length}`}{selectedEntry ? ` · ${selectedEntry.job.name}` : ''}
          </p>
          <div className="mt-2 h-2 rounded-full bg-muted" aria-hidden="true">
            <div className="h-2 rounded-full bg-primary" style={{ width: `${((stepIndex + 1) / steps.length) * 100}%` }} />
          </div>
          <h2 className="mt-3 text-2xl font-bold">{title}</h2>
        </div>

        {step === 'photo' && selfie && (
          <div className="space-y-3">
            {photoPreview ? (
              <>
                <img src={photoPreview} alt="Your selfie" className="h-72 w-full rounded-lg border border-border object-cover" />
                <Button variant="outline" onClick={retakeSelfie} className={big}><Camera /> Retake selfie</Button>
              </>
            ) : (
              <SelfieCamera onCapture={keepPhoto} />
            )}
            {fieldErrors.photo && <Message>{fieldErrors.photo}</Message>}
            {hasDraft && !photoFile && <Message tone="warning">We kept what you wrote. Take the selfie again to continue.</Message>}
          </div>
        )}

        {step === 'photo' && !selfie && (
          <div className="space-y-3">
            <input ref={photoInputRef} type="file" accept="image/*" capture="environment" onChange={handlePhoto} className="sr-only" tabIndex={-1} aria-hidden="true" />
            {photoPreview ? (
              <>
                <img src={photoPreview} alt="Your site photo" className="h-64 w-full rounded-lg border border-border object-cover" />
                <Button variant="outline" onClick={() => photoInputRef.current?.click()} className={big}><Camera /> Retake photo</Button>
              </>
            ) : (
              <Button variant="outline" onClick={() => photoInputRef.current?.click()} className="h-40 w-full flex-col border-2 border-dashed text-base">
                <Camera className="size-10" /> Take photo
              </Button>
            )}
            {fieldErrors.photo && <Message>{fieldErrors.photo}</Message>}
            {hasDraft && !photoFile && <Message tone="warning">We kept what you wrote. Take the photo again to continue.</Message>}
          </div>
        )}

        {step === 'report' && <p className="text-base text-muted-foreground">You can skip this and check out.</p>}
        {step === 'report' && (inlineReport ? (
          <div className="space-y-5">
            <DailyReportForm reportData={reportData} setReportData={setReportData} progressPhotos={progressPhotos.photos} onAddPhotos={progressPhotos.add} onRemovePhoto={progressPhotos.remove} />
            {fieldErrors.report_data && <Message>{fieldErrors.report_data}</Message>}
          </div>
        ) : (
          <div className="space-y-3">
            <p className="text-base text-muted-foreground">Choose the filled report: PDF, photo or Word file, up to 10 MB.</p>
            <input aria-label={`Choose ${reportLabel}`} type="file" accept=".jpg,.jpeg,.png,.pdf,.doc,.docx" onChange={handleReportFile} className="min-h-12 w-full rounded-md border border-input bg-background px-3 py-2 text-base" />
            {reportFile && <p className="text-base text-success">Chosen: {reportFile.name}</p>}
            {fieldErrors.report_file && <Message>{fieldErrors.report_file}</Message>}
          </div>
        ))}

        {step === 'location' && (
          <div className="space-y-3">
            {/* Whole sentences in separate text nodes, so Hindi mode can translate each one. */}
            <label htmlFor="attendance-notes" className="block text-base font-semibold text-foreground">Notes (optional)</label>
            <textarea id="attendance-notes" rows={3} value={notes} maxLength={MAX_NOTES} onChange={(event) => setNotes(event.target.value)} placeholder="Anything your supervisor should know" className={textareaClass} />
            <p className="text-base text-muted-foreground">{'Your phone will ask to share your location. Tap Allow.'} {sendingReport ? 'Your photo and report are ready.' : 'Your photo is ready.'}</p>
            {locationError && <Message>{locationError}</Message>}
            {formError && <Message tone={unconfirmed ? 'warning' : 'destructive'}>{formError}{!unconfirmed && ' '}{!unconfirmed && (sendingReport ? 'Your photo and report are still here. Tap Try again.' : 'Your photo is still here. Tap Try again.')}</Message>}
          </div>
        )}

        {sundayPanel}

        {last ? (
          <Button loading={locating || isPending || verifying} loadingLabel={locating ? 'Finding your location…' : verifying ? 'Checking if it was sent…' : 'Sending…'} onClick={handleSubmit} className={big}>
            <MapPin /> {locationError || formError ? 'Try again' : attendanceType === 'check_in' ? 'Allow location and check in' : 'Allow location and check out'}
          </Button>
        ) : (
          step === 'photo' && !photoFile
            ? (!selfie && <Button onClick={() => photoInputRef.current?.click()} className={big}><Camera /> Take photo</Button>)
            : <Button onClick={next} className={big}>{step === 'report' && !sendingReport ? 'Skip' : 'Next'}</Button>
        )}
        {stepIndex > 0 && !locating && !isPending && !verifying && (
          <Button variant="ghost" onClick={() => { setFieldErrors({}); setStepIndex(stepIndex - 1); }} className={big}>Back</Button>
        )}
      </div>
    );
  }

  const showHistory = done || choosing || visitBlocked || unconfirmed || (rosterError && rosterVisits.length === 0);

  return (
    <div className="mx-auto max-w-xl space-y-6">
      {outbox.pending > 0 && (
        <Card padding="p-5">
          <div className="space-y-3">
            <StatusBadge tone="warning">{`Waiting to send: ${outbox.pending}`}</StatusBadge>
            <p className="text-base text-muted-foreground">These are saved on this phone. They will be sent when the internet is back.</p>
            <Button variant="outline" loading={flushing} loadingLabel="Sending…" onClick={async () => { setFlushing(true); try { await outbox.flush(); } finally { setFlushing(false); } }} className={big}>Send now</Button>
          </div>
        </Card>
      )}
      {outbox.lastRejected.length > 0 && (
        <Card padding="p-5">
          <div className="space-y-3">
            <Message><span>A saved check-in was refused and removed.</span> <span>{outbox.lastRejected.map((item) => item.message).join(' ')}</span></Message>
            <Button variant="outline" onClick={outbox.dismissRejected} className={big}>Dismiss</Button>
          </div>
        </Card>
      )}

      <Card title="Check in/out" padding="p-5">
        {rosterError && rosterVisits.length > 0 && <div className="mb-4"><Message tone="warning">Your schedule could not refresh. Showing the last saved schedule.</Message></div>}
        {sundayError && <div className="mb-4"><Message tone="warning">Sunday requests did not load. {sundayError}</Message></div>}
        {body}
      </Card>

      {showHistory && (
        <Card title="Your recent check-ins" padding="p-5">
          <div className="space-y-3">
            {/* Only reports past their cut-off are a problem; today's open check-in is not. */}
            {overdueReports.length > 0 && (
              <Message>{`Report not sent: ${overdueReports.map((item) => `${jobName(item.job_id)} (${formatters.date(item.attendance_date)})`).join(', ')}`}</Message>
            )}
            {/* Saved on this phone, not sent yet: listed first, marked, so nothing looks lost. */}
            {outbox.entries.length > 0 && (
              <ul className="space-y-2">
                {outbox.entries.map((entry) => (
                  <li key={entry.id} className="space-y-1 rounded-lg border border-dashed border-border p-3 text-base">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="font-semibold">{`${entry.attendanceType === 'check_out' ? 'Checked out' : 'Checked in'} · ${formatters.dateTime(new Date(entry.queuedAt).toISOString())}`}</p>
                      <StatusBadge tone="warning">Waiting to send</StatusBadge>
                    </div>
                    <p className="text-muted-foreground">{entry.jobId ? jobName(Number(entry.jobId)) : 'No job'}</p>
                  </li>
                ))}
              </ul>
            )}
            {isLoading ? (
              <p role="status" className="text-base text-muted-foreground">Loading…</p>
            ) : attendanceError && records.length === 0 ? (
              <div className="space-y-3">
                <Message>Your check-ins did not load. {getApiErrorMessage(attendanceError)}</Message>
                <Button variant="secondary" onClick={() => refetchAttendance()} className={big}>Try again</Button>
              </div>
            ) : records.length === 0 ? (
              outbox.entries.length === 0 && <p className="text-base text-muted-foreground">No check-ins yet.</p>
            ) : (
              <>
                {attendanceError && <Message tone="warning">Showing saved check-ins. The latest ones did not load.</Message>}
                <ul className="max-h-96 space-y-2 overflow-y-auto">
                  {records.map((r) => (
                    <li key={r.id} className="rounded-lg border border-border p-3 text-base">
                      <p className="font-semibold">{r.attendance_type === 'check_out' ? 'Checked out' : 'Checked in'} · {formatters.dateTime(r.recorded_at)}</p>
                      <p className="text-muted-foreground">{r.job_id ? (jobs.find((job) => job.id === r.job_id)?.name || `Job ${r.job_id}`) : 'No job'}</p>
                      {r.report_status === 'submitted_late' && <p className="font-semibold text-destructive">Report sent late</p>}
                      {r.report_document_url && <a href={r.report_document_url} download target="_blank" rel="noreferrer" className="font-medium text-primary underline">View report</a>}
                    </li>
                  ))}
                </ul>
              </>
            )}
            <Button variant="outline" onClick={() => { setRequestDate(nextSundayISO()); fetchSundayRequests(); setSundayModalVisible(true); }} className={big}>
              Sunday work requests
            </Button>
          </div>
        </Card>
      )}

      <Modal isOpen={sundayModalVisible} onClose={() => setSundayModalVisible(false)} title="Sunday work requests">
        <div className="space-y-6">
          <div className="space-y-3">
            <label htmlFor="sunday-request-date" className="text-base font-semibold text-foreground">Date</label>
            <Input id="sunday-request-date" type="date" value={requestDate} onChange={(e) => setRequestDate(e.target.value)} className="h-12 text-base md:text-base" />
            {selectedSundayRequest ? (
              <p className="text-base text-muted-foreground">A request for this date is already {selectedSundayRequest.status}.</p>
            ) : (
              <>
                <label htmlFor="sunday-request-reason" className="block text-base font-semibold text-foreground">Reason (optional)</label>
                <Input id="sunday-request-reason" value={sundayReason} onChange={(e) => setSundayReason(e.target.value)} maxLength={500} className="h-12 text-base md:text-base" />
                <Button disabled={sundaySubmitting} onClick={() => submitSundayRequest(true)} className={big}>
                  {sundaySubmitting ? 'Sending…' : 'Ask to work this day'}
                </Button>
              </>
            )}
          </div>
          <div className="space-y-3">
            <h4 className="text-base font-semibold text-foreground">Earlier requests</h4>
            {sundayRequests.length === 0 ? (
              <p className="text-base text-muted-foreground">No requests yet.</p>
            ) : (
              <ul className="max-h-60 space-y-2 overflow-y-auto pr-1">
                {sundayRequests.map((req) => (
                  <li key={req.id} className="space-y-1 rounded-lg border border-border p-3">
                    <div className="flex items-center justify-between">
                      <span className="text-base font-semibold text-foreground">{req.request_date}</span>
                      <StatusBadge tone={req.status === 'approved' ? 'success' : req.status === 'rejected' ? 'danger' : 'warning'}>{req.status}</StatusBadge>
                    </div>
                    {req.reason && <p className="text-sm text-muted-foreground">Reason: {req.reason}</p>}
                    {req.review_notes && <p className="text-sm text-muted-foreground">Notes: {req.review_notes}</p>}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </Modal>
    </div>
  );
};

export default DailyAttendance;
