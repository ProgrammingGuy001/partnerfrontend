// Submissions that could not be sent (no signal) wait here, on the phone, and go out later:
// check-ins/outs, material requests and GRNs, in one queue, oldest first.
// Separate DB from photoDraft so neither one's versioning can break the other.
// The DB keeps its first name: renaming it would strand entries already saved on phones.
import { dashboardApi } from '@api/dashboardApi';
import { bomAPI } from '@api/bomApi';
import { grnApi } from '@api/grnApi';

// kind -> how to send it. Entries saved before kinds existed are check-ins.
const SENDERS = {
  attendance: (args) => dashboardApi.recordAttendance(args),
  requisite: ({ body }) => bomAPI.submitRequisite(body),
  grn: ({ grnId, packages }) => grnApi.submit(grnId, packages),
};
const REFUSED = {
  attendance: 'The server refused this check-in.',
  requisite: 'The server refused this material request.',
  grn: 'The server refused this GRN.',
};

const open = () => new Promise((resolve, reject) => {
  const request = indexedDB.open('attendance-outbox', 1);
  request.onupgradeneeded = () => request.result.createObjectStore('entries', { keyPath: 'id' });
  request.onsuccess = () => resolve(request.result);
  request.onerror = () => reject(request.error);
});

const run = async (mode, action) => {
  const db = await open();
  try {
    return await new Promise((resolve, reject) => {
      const request = action(db.transaction('entries', mode).objectStore('entries'));
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  } finally {
    db.close();
  }
};

const listeners = new Set();
let lastRejected = [];
const notify = () => listeners.forEach((fn) => fn());

export const subscribe = (fn) => { listeners.add(fn); return () => listeners.delete(fn); };
export const getLastRejected = () => lastRejected;
export const clearRejected = () => { lastRejected = []; notify(); };

// entry = { kind, ...what SENDERS[kind] needs } (files included for check-ins).
export const add = async (entry) => {
  const stored = { ...entry, id: `${Date.now()}-${Math.random().toString(36).slice(2)}`, queuedAt: Date.now() };
  await run('readwrite', (store) => store.put(stored));
  notify();
  return stored;
};

export const list = async () => {
  const all = await run('readonly', (store) => store.getAll());
  return all.map((entry) => ({ kind: 'attendance', ...entry })).sort((a, b) => a.queuedAt - b.queuedAt);
};

export const remove = async (id) => {
  await run('readwrite', (store) => store.delete(id));
  notify();
};

// A 4xx means the server read it and said no (duplicate, validation): retrying cannot help.
// 401/408/429, 5xx and anything without a status are temporary: keep the entry and stop.
const isRejection = (err) => err?.status >= 400 && err.status < 500 && ![401, 408, 429].includes(err.status);

// Oldest first. Stops at the first entry that cannot be sent right now.
export const flushEntries = async (entries, send, drop) => {
  const sent = [];
  const rejected = [];
  for (const { id, queuedAt, kind = 'attendance', ...args } of entries) {
    try {
      await send(kind, args);
      await drop(id);
      sent.push(id);
    } catch (err) {
      if (!isRejection(err)) break;
      await drop(id);
      rejected.push({ id, kind, queuedAt, attendanceType: args.attendanceType, message: err.message || REFUSED[kind] });
    }
  }
  return { sent, rejected };
};

let inFlight = null;

export const flush = () => {
  inFlight ??= (async () => {
    try {
      const result = await flushEntries(await list(), (kind, args) => SENDERS[kind](args), remove);
      if (result.rejected.length) { lastRejected = [...lastRejected, ...result.rejected]; notify(); }
      return result;
    } catch {
      return { sent: [], rejected: [] }; // IndexedDB unavailable: nothing to send
    } finally {
      inFlight = null;
    }
  })();
  return inFlight;
};

// True when the request never got an answer because the phone has no signal.
// (axiosConfig rejects with no `status` and one of these two messages; a timeout is
// not matched because the server may have saved it.)
export const isNetworkFailure = (err) => !err?.status && !err?.data
  && (navigator.onLine === false || /^(Connection lost|Could not connect)/.test(err?.message || ''));

const QUERIES_AFTER_SEND = ['partner-attendance', 'partner-roster', 'partner-jobs', 'partner-job', 'requisite-history', 'grn'];

export const flushAndRefresh = async (queryClient) => {
  const result = await flush();
  if (result.sent.length) QUERIES_AFTER_SEND.forEach((key) => queryClient.invalidateQueries({ queryKey: [key] }));
  return result;
};

// Call once at startup: sends waiting entries now and whenever the phone gets signal back.
export const startOutboxSync = (queryClient) => {
  const go = () => flushAndRefresh(queryClient);
  window.addEventListener('online', go);
  go();
  return () => window.removeEventListener('online', go);
};
