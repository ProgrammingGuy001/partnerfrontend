
// A dev server with no .env talks to the local API, never production.
const RAW_API_BASE_URL = import.meta.env.VITE_API_BASE_URL || (import.meta.env.DEV ? 'http://localhost:8000/api/v1' : 'https://adminapi.modula.in/api/v1');

// Backward compatibility: some envs still point to .../api/v1/auth.
export const API_BASE_URL = RAW_API_BASE_URL.replace(/\/+$/, '').replace(/\/auth$/, '');

// App Info
export const APP_NAME = import.meta.env.VITE_APP_NAME || 'Modula';

// Job Status
export const JOB_STATUS = {
  CREATED: 'created',
  IN_PROGRESS: 'in_progress',
  COMPLETED: 'completed',
  PAUSED: 'paused',
};

// Job status in plain words for installers. Every screen uses this one list.
export const JOB_STATUS_LABELS = {
  [JOB_STATUS.CREATED]: 'Not started',
  pending_approval: 'Waiting for approval',
  creation_rejected: 'Rejected',
  [JOB_STATUS.IN_PROGRESS]: 'Working',
  [JOB_STATUS.PAUSED]: 'Paused',
  [JOB_STATUS.COMPLETED]: 'Done',
};

// Job Status Colors (Tailwind classes)
// Verification Steps
export const VERIFICATION_STEPS = {
  PAN: 'pan',
  BANK: 'bank',
  DOCUMENT: 'document',
};

// File Upload
export const MAX_FILE_SIZE = 5 * 1024 * 1024; // 5MB
export const ALLOWED_FILE_TYPES = [
  'image/jpeg',
  'image/jpg',
  'image/png',
  'application/pdf',
];

// Local Storage Keys
export const STORAGE_KEYS = {
  AUTH_TOKEN: 'auth_token',
  USER_DATA: 'user_data',
  PHONE_NUMBER: 'phone_number',
};

// Routes
export const ROUTES = {
  REGISTER: '/register',
  LOGIN: '/login',
  VERIFY_OTP: '/verify-otp',
  VERIFICATION: '/verification',
  DASHBOARD: '/dashboard',
  JOB_DETAIL: '/dashboard/jobs/:id',
};
