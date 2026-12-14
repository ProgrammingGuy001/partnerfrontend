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
import Message from '@components/common/Message';
import { useAttendance, useJobs, useRecordAttendance, useRoster } from '@hooks/useQueryHooks';
import { useAuthStore } from '@store/authStore';
import { useProgressPhotos } from '@hooks/useProgressPhotos';
import { formatters } from '@utils/formatters';
import { compressImageFile } from '@utils/image';
import { collapseRosterVisits, pickVisit, visitAttendanceType, visitCanRecord, visitKey, visitTime } from '@utils/attendanceFlow';
import { isSundayIST, todayIST } from '@utils/istDate';
import { emptyReport, hasAccomplishment, normalizeReport } from '@utils/dailyReport';
import { checkOutReportLabel, filesDailyInstallationReport } from '@utils/jobDocuments';
import { rosterStatusLabel, ROSTER_STATUS_TONE } from '@utils/status';
import { Camera, CircleCheck, CloudOff, MapPin } from 'lucide-react';
import DailyReportForm from './DailyReportForm';
import CallSupervisorButton from './CallSupervisorButton';
import BlockedCheckIn from './BlockedCheckIn';
import { blockedBadge, isBlockedToday } from '@utils/blockedCheckIn';
import SelfieCamera from './SelfieCamera';
import { add as queueEntry, isNetworkFailure, PHOTO_REFUSED } from '@utils/outbox';
import { useOutbox } from '@hooks/useOutbox';
import { loadPhotoDraft, savePhotoDraft, clearPhotoDraft, purgeOtherPhotoDrafts } from '../../utils/photoDraft';
import { getApiErrorMessage, getApiFieldErrors } from '../../api/apiErrors';

const DRAFT_PREFIX = 'attendance-draft:';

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

const UNCONFIRMED = "We could not confirm it was sent. Check 'Your recent check-ins' below, then try again if it is missing.";
const UNCONFIRMED_HISTORY = 'We could not confirm it was saved. Check your recent check-ins.';
const PHOTO_REFUSED_MESSAGE = "This photo can't be used. Take a new one.";
const MAX_ATTENDANCE_PHOTO_BYTES = 5 * 1024 * 1024;
const MAX_REPORT_FILE_BYTES = 10 * 1024 * 1024;
const big = 'h-12 w-full text-base';
const MAX_NOTES = 500;
const textareaClass = 'w-full min-h-12 rounded-md border border-input bg-background px-3 py-3 text-base outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50';

const DailyAttendance = ({ initialRosterEntryId = '', initialJobId = '', addReport = false }) => {
  const userId = useAuthStore((state) => state.user?.id);
  const photoInputRef = useRef(null);
  const [photoFile, setPhotoFile] = useState(null);
  const [photoPreview, setPhotoPreview] = useState(null);
  const [locating, setLocating] = useState(false);
  // Typed text (sessionStorage) and the site photo (IndexedDB) survive a reload.
  // The flow restarts at the photo step with both waiting. Drafts belong to one day, one
  // person and one job. The selfie is never saved: it stays in memory only.
  const today = todayIST();
  const draftPrefix = `${DRAFT_PREFIX}${today}:${userId ?? 'x'}:`;
  const draftKey = `${draftPrefix}${initialRosterEntryId ? `e${initialRosterEntryId}` : initialJobId ? `j${initialJobId}` : 'general'}${addReport ? ':report' : ''}`;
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
  const { data: attendanceData, isLoading, error: attendanceError, refetch: refetchAttendance } = useAttendance();
  const { data: jobs = [] } = useJobs();
  const { data: roster = { entries: [] }, isLoading: rosterLoading, error: rosterError, refetch: refetchRoster } = useRoster(today);
  const records = attendanceData?.records || [];
  const historyLoaded = Boolean(attendanceData);
  const jobName = (id) => {
    const job = jobs.find((j) => j.id === id);
    return job?.customer_name || job?.name || `Job #${id}`;
  };
  const rosterVisits = collapseRosterVisits(roster.entries || []);
  const [photoRefused, setPhotoRefused] = useState(false);
  const [cameraHint, setCameraHint] = useState(false);
  const { mutateAsync: record, isPending } = useRecordAttendance();
  const outbox = useOutbox('attendance');
  const [flushing, setFlushing] = useState(false);

  const hasLink = Boolean(initialRosterEntryId || initialJobId);
  const sunday = isSundayIST();
  const suggestedEntry = pickVisit(rosterVisits, initialRosterEntryId, initialJobId);
  // With a link, or exactly one job today, there is nothing to choose.
  const autoChosen = hasLink || rosterVisits.length === 1;
  const chosenKey = selectedVisitId ?? (autoChosen ? (suggestedEntry ? visitKey(suggestedEntry) : '') : null);
  const choosing = chosenKey === null && !rosterLoading && !addReport;
  // Adding a report to an earlier check-out: the job is known from the link, not from today's list.
  const reportJob = addReport ? jobs.find((j) => String(j.id) === String(initialJobId)) : null;
  const reportEntry = addReport && initialJobId
    ? { id: initialRosterEntryId || null, job_id: Number(initialJobId), job: reportJob || { name: jobName(Number(initialJobId)) }, status: 'checked_in', blocked_reason: null }
    : null;
  const selectedEntry = reportEntry || rosterVisits.find((entry) => visitKey(entry) === chosenKey);
  // What the server is told: the entry id, or nothing for an assigned job (it gets the job id).
  const rosterEntryId = selectedEntry?.id != null ? String(selectedEntry.id) : '';
  const requestedVisitMissing = !selectedEntry && (Boolean(chosenKey) || (hasLink && !rosterLoading && !suggestedEntry && selectedVisitId === null));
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
  // Only something typed or picked in this visit is worth a "Leave site?" warning; a restored draft is not.
  const [enteredHere, setEnteredHere] = useState(false);
  const unsaved = !done && enteredHere && (hasDraft || Boolean(photoFile || reportFile));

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

  // Old days, other people and the old shared "general" draft go.
  useEffect(() => {
    purgeOtherPhotoDrafts(draftPrefix);
    Object.keys(sessionStorage).filter((k) => k.startsWith(DRAFT_PREFIX) && !k.startsWith(draftPrefix)).forEach((k) => sessionStorage.removeItem(k));
  }, [draftPrefix]);

  useEffect(() => {
    let live = true;
    if (selfie) return undefined;
    loadPhotoDraft(draftKey).then((file) => {
      if (!live || !file) return;
      setPhotoFile((current) => current || file);
      setPhotoPreview((current) => current || URL.createObjectURL(file));
    });
    return () => { live = false; };
  }, [draftKey, selfie]);

  useEffect(() => { if (done) clearPhotoDraft(draftKey); }, [done, draftKey]);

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
    setPhotoRefused(false);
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
    setEnteredHere(true);
    setPhotoRefused(false);
    setPhotoFile(file);
    setPhotoPreview(URL.createObjectURL(file));
    // The selfie is a face: it lives in memory only, never on the phone's storage.
    if (!selfie) savePhotoDraft(draftKey, file);
  };

  const handlePhoto = async (event) => {
    const picked = event.target.files?.[0];
    event.target.value = '';
    if (picked) {
      setCameraHint(false);
      keepPhoto(await compressImageFile(picked));
    } else {
      // Some phones return nothing when camera access is off.
      setCameraHint(true);
    }
  };

  // A retaken photo reopens the camera.
  const retakePhoto = () => {
    clearPhotoDraft(draftKey);
    setPhotoFile(null);
    setPhotoPreview(null);
  };

  // The server said it cannot use the photo: go back to the camera.
  const takeNewPhoto = () => {
    retakePhoto();
    setPhotoRefused(false);
    setFormError('');
    setFieldErrors({});
    setStepIndex(0);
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
  const confirmSent = async (lastRecordId, hadHistory) => {
    // Without the history from before sending, any record could be the old one: do not claim it.
    if (!hadHistory) {
      setFormError(UNCONFIRMED_HISTORY);
      setUnconfirmed(true);
      return;
    }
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
    const hadHistory = historyLoaded;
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
        notes: notes.trim() || undefined,
    };
    try {
      const result = await record(submission);
      finishSuccess(result);
    } catch (err) {
      if (isNetworkFailure(err)) {
        try {
          await queueEntry({ kind: 'attendance', ...submission });
          setDone({ kind: 'queued', attendanceType });
          return resetFlow();
        } catch { /* could not save on the phone either: fall through to the plain error */ }
      }
      if (err?.uncertain) return confirmSent(lastRecordId, hadHistory);
      // The server read the photo and refused it: trying the same one again cannot work.
      if (PHOTO_REFUSED.includes(err?.status)) {
        setPhotoRefused(true);
        setFormError(PHOTO_REFUSED_MESSAGE);
        return;
      }
      setFormError(getApiErrorMessage(err));
      setFieldErrors(getApiFieldErrors(err));
    }
  };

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
  } else if (rosterLoading && !addReport) {
    body = <p role="status" className="py-8 text-center text-base text-muted-foreground">Loading today&apos;s work…</p>;
  } else if (rosterError && rosterVisits.length === 0 && !addReport) {
    body = (
      <div className="space-y-3">
        <Message>{getApiErrorMessage(rosterError)} Your schedule did not load.</Message>
        <Button onClick={() => refetchRoster()} className={big}>Try again</Button>
      </div>
    );
  } else if (choosing) {
    body = (
      <div className="space-y-3">
        <h2 className="text-xl font-bold">{rosterVisits.length ? 'Which job are you at?' : 'No job for you today'}</h2>
        {rosterVisits.map((entry) => (
          <Button key={visitKey(entry)} variant="outline" onClick={() => choose(visitKey(entry))} className="h-auto min-h-12 w-full flex-col items-start gap-1 whitespace-normal py-3 text-left text-base">
            <span className="font-semibold">{entry.job.name}</span>
            <span className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
              {visitTime(entry)}
              <StatusBadge tone={ROSTER_STATUS_TONE[entry.status]}>{blockedBadge(entry) || rosterStatusLabel(entry)}</StatusBadge>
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
        {isBlockedToday(selectedEntry) ? (
          <BlockedCheckIn entry={selectedEntry} phone={selectedEntry.job?.supervisor_phone} />
        ) : (
        <p className="text-base">
          {requestedVisitMissing ? 'This job is not yours today. Ask your supervisor.'
            : selectedEntry.status === 'scheduled' ? `Check in opens at ${selectedEntry.slot_start}.`
            : ['completed', 'auto_closed'].includes(selectedEntry.status) ? 'This job is done for today. There is nothing more to do.'
            : 'Check in is closed for this job. Ask your supervisor.'}
        </p>
        )}
        {selectedEntry && <Button asChild variant="outline" className={big}><Link to={`/dashboard/jobs/${jobId}`}>Open this job</Link></Button>}
        {!isBlockedToday(selectedEntry) && <CallSupervisorButton phone={selectedEntry?.job?.supervisor_phone} className={big} />}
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
                <Button variant="outline" onClick={retakePhoto} className={big}><Camera /> Retake selfie</Button>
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
            {cameraHint && !photoPreview && <Message tone="warning">No photo came back. Allow the camera for this site in your phone settings, then tap Take photo again.</Message>}
            {hasDraft && !photoFile && <Message tone="warning">We kept what you wrote. Take the photo again to continue.</Message>}
          </div>
        )}

        {step === 'report' && <p className="text-base text-muted-foreground">You can skip this and check out.</p>}
        {step === 'report' && (inlineReport ? (
          <div className="space-y-5">
            <DailyReportForm reportData={reportData} setReportData={(value) => { setEnteredHere(true); setReportData(value); }} progressPhotos={progressPhotos.photos} onAddPhotos={progressPhotos.add} onRemovePhoto={progressPhotos.remove} />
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
            <textarea id="attendance-notes" rows={3} value={notes} maxLength={MAX_NOTES} onChange={(event) => { setEnteredHere(true); setNotes(event.target.value); }} placeholder="Anything your supervisor should know" className={textareaClass} />
            <p className="text-base text-muted-foreground">{'Your phone will ask to share your location. Tap Allow.'} {sendingReport ? 'Your photo and report are ready.' : 'Your photo is ready.'}</p>
            {locationError && <Message>{locationError}</Message>}
            {formError && <Message tone={unconfirmed ? 'warning' : 'destructive'}>{formError}{!unconfirmed && !photoRefused && ' '}{!unconfirmed && !photoRefused && (sendingReport ? 'Your photo and report are still here. Tap Try again.' : 'Your photo is still here. Tap Try again.')}</Message>}
          </div>
        )}

        {last && photoRefused ? (
          <Button onClick={takeNewPhoto} className={big}><Camera /> Take new photo</Button>
        ) : last ? (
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
        {sunday && <p className="mb-4 text-base text-muted-foreground">Sunday work is reviewed by your supervisor.</p>}
        {body}
      </Card>

      {showHistory && (
        <Card title="Your recent check-ins" padding="p-5">
          <div className="space-y-3">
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
                  {records.map((r) => {
                    // The midnight close is not the installer's check-out: no time, so it is not mistaken for one.
                    const autoClosed = r.attendance_type === 'check_out' && r.checkout_source === 'auto';
                    const canAddReport = r.attendance_type === 'check_out' && r.job_id && !r.report_document_url;
                    return (
                      <li key={r.id} className="space-y-1 rounded-lg border border-border p-3 text-base">
                        <p className="font-semibold">{autoClosed ? 'Did not check out' : `${r.attendance_type === 'check_out' ? 'Checked out' : 'Checked in'} · ${formatters.dateTime(r.recorded_at)}`}</p>
                        <p className="text-muted-foreground">{r.job_id ? (jobs.find((job) => job.id === r.job_id)?.name || `Job ${r.job_id}`) : 'No job'}</p>
                        {r.report_document_url && <a href={r.report_document_url} download target="_blank" rel="noreferrer" className="font-medium text-primary underline">View report</a>}
                        {canAddReport && (
                          <Button asChild variant="outline" className="h-12 w-full">
                            <Link to={`/attendance?job=${r.job_id}${r.roster_entry_id ? `&entry=${r.roster_entry_id}` : ''}&report=1`}>Add report</Link>
                          </Button>
                        )}
                      </li>
                    );
                  })}
                </ul>
              </>
            )}
          </div>
        </Card>
      )}

    </div>
  );
};

export default DailyAttendance;
