import {
  createSundayWorkRequestApiV1DashboardSundayRequestsPost,
  finishAssignedJobApiV1DashboardJobsJobIdFinishPost,
  getIndependentAttendanceApiV1DashboardAttendanceGet,
  getJobChecklistsApiV1DashboardJobsJobIdChecklistsGet,
  getSingleJobApiV1DashboardJobsJobIdGet,
  listMySundayWorkRequestsApiV1DashboardSundayRequestsGet,
  recordIndependentAttendanceApiV1DashboardAttendancePost,
  startAssignedJobApiV1DashboardJobsJobIdStartPost,
  uploadCompletionDocumentApiV1DashboardJobsJobIdCompletionDocumentsDocumentTypePost,
  type BodyRecordIndependentAttendanceApiV1DashboardAttendancePost,
  type JobFinish,
  type JobStart,
} from './generatedClient';

const data = async <T>(request: Promise<{ data: T }>) => (await request).data;

export const getJob = (jobId: number) => data(getSingleJobApiV1DashboardJobsJobIdGet({ path: { job_id: jobId }, throwOnError: true }));
export const getJobChecklists = (jobId: number) => data(getJobChecklistsApiV1DashboardJobsJobIdChecklistsGet({ path: { job_id: jobId }, throwOnError: true }));
export const startJob = (jobId: number, body: JobStart) => data(startAssignedJobApiV1DashboardJobsJobIdStartPost({ path: { job_id: jobId }, body, throwOnError: true }));
export const finishJob = (jobId: number, body: JobFinish) => data(finishAssignedJobApiV1DashboardJobsJobIdFinishPost({ path: { job_id: jobId }, body, throwOnError: true }));

export const uploadCompletionDocument = (jobId: number, documentType: string, file: File) => data(
  uploadCompletionDocumentApiV1DashboardJobsJobIdCompletionDocumentsDocumentTypePost({ path: { job_id: jobId, document_type: documentType }, body: { file }, throwOnError: true }),
);

export const recordAttendance = (body: BodyRecordIndependentAttendanceApiV1DashboardAttendancePost) => data(
  recordIndependentAttendanceApiV1DashboardAttendancePost({ body, throwOnError: true }),
);
export const getAttendance = (skip = 0, limit = 50) => data(getIndependentAttendanceApiV1DashboardAttendanceGet({ query: { skip, limit }, throwOnError: true }));
export const getSundayRequests = () => data(listMySundayWorkRequestsApiV1DashboardSundayRequestsGet({ throwOnError: true }));
export const createSundayRequest = (requestDate: string, reason?: string) => data(createSundayWorkRequestApiV1DashboardSundayRequestsPost({ body: { request_date: requestDate, reason: reason?.trim() || null }, throwOnError: true }));
