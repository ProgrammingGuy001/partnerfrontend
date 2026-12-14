// Everything one installer leaves on a phone: unsent check-ins, photo drafts, material lists.
// Wiped on logout and when a different person signs in, so the next user never sees or sends it.
import useRequisiteStore from '@store/requisiteStore';

const deleteDb = (name) => new Promise((resolve) => {
  try {
    const request = indexedDB.deleteDatabase(name);
    request.onsuccess = request.onerror = request.onblocked = () => resolve();
  } catch { resolve(); }
});

export const wipeLocalUserData = async () => {
  try {
    useRequisiteStore.getState().clearBucket();
    localStorage.removeItem('requisite-storage');
    Object.keys(sessionStorage).filter((k) => k.startsWith('attendance-draft:')).forEach((k) => sessionStorage.removeItem(k));
  } catch { /* storage can be unavailable */ }
  await Promise.all([deleteDb('attendance-drafts'), deleteDb('attendance-outbox')]);
};
