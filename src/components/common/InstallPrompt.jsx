import { useEffect, useState } from 'react';
import Button from './Button';
import Card from './Card';

const KEY = 'install-prompt'; // "dismissed" or "installed"

const isStandalone = () =>
  window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;
// iPadOS reports itself as a Mac; touch points give it away.
const isIOS = () =>
  /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

// Count app opens once per page load: the prompt waits for a second visit, not the first.
let visits = 0;
try {
  visits = Number(localStorage.getItem(`${KEY}-visits`) || 0) + 1;
  localStorage.setItem(`${KEY}-visits`, String(visits));
} catch {
  // Private mode: no counter, no prompt.
}

/**
 * Android/desktop Chrome: our own Install button (the browser's mini-infobar is suppressed).
 * iOS has no install prompt, so Safari gets a one-time "Share → Add to Home Screen" hint.
 */
export default function InstallPrompt() {
  const [installEvent, setInstallEvent] = useState(null);
  const [hidden, setHidden] = useState(() => isStandalone() || visits < 2 || Boolean(localStorage.getItem(KEY)));

  useEffect(() => {
    const onPrompt = (event) => {
      event.preventDefault();
      setInstallEvent(event);
    };
    const onInstalled = () => {
      localStorage.setItem(KEY, 'installed');
      setHidden(true);
    };
    window.addEventListener('beforeinstallprompt', onPrompt);
    window.addEventListener('appinstalled', onInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', onPrompt);
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, []);

  const ios = isIOS();
  if (hidden || (!installEvent && !ios)) return null;

  const dismiss = () => {
    localStorage.setItem(KEY, 'dismissed');
    setHidden(true);
  };
  const install = async () => {
    installEvent.prompt();
    const { outcome } = await installEvent.userChoice;
    localStorage.setItem(KEY, outcome === 'accepted' ? 'installed' : 'dismissed');
    setHidden(true);
  };

  return (
    <div role="dialog" aria-label="Install the app" className="fixed inset-x-4 bottom-24 z-40 lg:inset-x-auto lg:right-6 lg:bottom-6 lg:w-96">
      <Card padding="space-y-3 p-4">
        <p className="text-base font-semibold">{ios ? 'Add Modula to your home screen' : 'Install the Modula app'}</p>
        <p className="text-sm text-muted-foreground">
          {ios
            ? 'Tap the Share button, then Add to Home Screen. Modula then opens full screen, like any other app.'
            : 'Modula then opens from your home screen, full screen, like any other app.'}
        </p>
        <div className="flex justify-end gap-3">
          {ios ? (
            <Button onClick={dismiss}>Got it</Button>
          ) : (
            <>
              <Button variant="outline" onClick={dismiss}>Not now</Button>
              <Button onClick={install}>Install</Button>
            </>
          )}
        </div>
      </Card>
    </div>
  );
}
