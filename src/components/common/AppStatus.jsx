import { useSyncExternalStore } from 'react';
import { useRegisterSW } from 'virtual:pwa-register/react';
import Button from './Button';

const subscribe = (cb) => {
  window.addEventListener('online', cb);
  window.addEventListener('offline', cb);
  return () => {
    window.removeEventListener('online', cb);
    window.removeEventListener('offline', cb);
  };
};

/**
 * App-level strip: "no internet" and "new version". The update never applies on its own,
 * so an installer mid-check-in is not reloaded out of a half-filled form.
 */
export default function AppStatus() {
  const online = useSyncExternalStore(subscribe, () => navigator.onLine);
  const {
    needRefresh: [needRefresh],
    updateServiceWorker,
  } = useRegisterSW();

  if (online && !needRefresh) return null;
  return (
    <div
      role="status"
      className="fixed inset-x-0 top-0 z-50 flex items-center justify-center gap-3 bg-muted px-4 py-2 pt-[max(env(safe-area-inset-top),0.5rem)] text-sm text-muted-foreground"
    >
      {!online ? (
        <span>You are offline. Check-ins will be saved on this phone and sent later.</span>
      ) : (
        <>
          <span>Update available</span>
          <Button size="sm" onClick={() => updateServiceWorker(true)}>
            Refresh
          </Button>
        </>
      )}
    </div>
  );
}
