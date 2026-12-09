import React from 'react';
import Card from './Card';
import Button from './Button';


// After a deploy, an open tab asks for page files that no longer exist. One automatic
// reload fetches the new ones; the timestamp stops a reload loop if the file is truly gone.
const CHUNK_ERROR = /dynamically imported module|Importing a module script failed|Loading chunk/i;
const RELOADED_AT = 'chunk-reload-at';
const reloadOnceForChunkError = (error) => {
  const last = Number(sessionStorage.getItem(RELOADED_AT) || 0);
  if (!CHUNK_ERROR.test(String(error?.message)) || Date.now() - last < 30_000) return false;
  sessionStorage.setItem(RELOADED_AT, String(Date.now()));
  window.location.reload();
  return true;
};

// A render error shows a recovery screen instead of a blank page.
// Plain links and reloads are used on purpose: the router may be what failed.
class ErrorBoundary extends React.Component {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error) {
    if (reloadOnceForChunkError(error)) return;
    console.error('Page failed to render', error);
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div className="flex min-h-dvh items-center justify-center bg-background p-4">
        <Card className="w-full max-w-md" padding="p-6 space-y-4">
          <div role="alert">
            <h1 className="text-xl font-semibold">This page couldn't load</h1>
            <p className="mt-1 text-muted-foreground">Reload to try again. If it keeps happening, go back to the home screen.</p>
          </div>
          <div className="flex flex-col gap-2 sm:flex-row">
            <Button fullWidth onClick={() => window.location.reload()}>Reload</Button>
            <Button fullWidth variant="outline" onClick={() => window.location.assign('/dashboard')}>Go to home</Button>
          </div>
        </Card>
      </div>
    );
  }
}

export default ErrorBoundary;
