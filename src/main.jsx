import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import App from './App.jsx'
import LanguageGate from './components/common/LanguageGate'
import AppStatus from './components/common/AppStatus'
import './index.css'
import { useAuthStore } from './store/authStore'
import useChecklistStore from './store/checklistStore'
import { useDashboardStore } from './store/dashboardStore'
import { useVerificationStore } from './store/verificationStore'
import { startOutboxSync, setOutboxUser, flushAndRefresh } from '@utils/outbox'
import { wipeLocalUserData } from '@utils/localData'

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 5 * 60 * 1000, // 5 minutes
      gcTime: 10 * 60 * 1000, // 10 minutes
      retry: 1,
      refetchOnWindowFocus: false,
      refetchOnReconnect: true,
    },
    mutations: {
      retry: false,
    },
  },
});

// Phone data (unsent check-ins, drafts, material lists) belongs to one person. An expired
// session keeps it for the same person to sign back in; a different person starts clean.
// Logout wipes it explicitly (see useAuth).
const LAST_USER = 'last-user-id';
let userChange = Promise.resolve();
const onUserChange = (id, previousId) => {
  setOutboxUser(null);
  if (id == null) return;
  userChange = userChange.then(async () => {
    let last = null;
    try { last = localStorage.getItem(LAST_USER); } catch { /* private mode */ }
    if ((last && last !== String(id)) || (previousId != null && previousId !== id)) await wipeLocalUserData();
    try { localStorage.setItem(LAST_USER, String(id)); } catch { /* private mode */ }
    setOutboxUser(id);
    flushAndRefresh(queryClient);
  });
};

// Clear every account's data on expiry, logout, or account switch.
useAuthStore.subscribe((state, previous) => {
  if (state.user?.id !== previous.user?.id) {
    queryClient.clear();
    useChecklistStore.getState().resetStore();
    useDashboardStore.getState().resetDashboard();
    useVerificationStore.getState().resetVerification();
    onUserChange(state.user?.id, previous.user?.id);
  }
});

// Send check-ins saved offline: now, and whenever the phone reconnects.
startOutboxSync(queryClient);

// Installed apps keep their saved check-ins and drafts: ask the browser not to evict them.
// Only when installed, where Chrome and Safari grant it silently (no permission prompt on load).
if (window.matchMedia('(display-mode: standalone)').matches) navigator.storage?.persist?.();

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      {/* Outside the language gate: it registers the service worker, which must not wait for a first-visit choice. */}
      <AppStatus />
      <LanguageGate>
        <App />
      </LanguageGate>
    </QueryClientProvider>
  </StrictMode>,
)
