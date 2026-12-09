// Keeps the check-in photo across a page reload (sessionStorage cannot hold files).
// Every call fails soft: losing the draft only means taking the photo again.
const open = () => new Promise((resolve, reject) => {
  const request = indexedDB.open('attendance-drafts', 1);
  request.onupgradeneeded = () => request.result.createObjectStore('photos');
  request.onsuccess = () => resolve(request.result);
  request.onerror = () => reject(request.error);
});

const run = async (mode, action) => {
  try {
    const db = await open();
    return await new Promise((resolve, reject) => {
      const request = action(db.transaction('photos', mode).objectStore('photos'));
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  } catch {
    return undefined;
  }
};

export const loadPhotoDraft = (key) => run('readonly', (store) => store.get(key));
export const savePhotoDraft = (key, file) => run('readwrite', (store) => store.put(file, key));
export const clearPhotoDraft = (key) => run('readwrite', (store) => store.delete(key));
