import { Navigate, Outlet } from 'react-router-dom';
import { useAuthStore } from '@store/authStore';
import { isAccountReady } from '@utils/account';
import LoadingSpinner from '@components/common/LoadingSpinner';

/**
 * Public Route Wrapper
 * For routes like login/register
 * Redirects to dashboard if already authenticated
 */
function PublicRoute() {
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated);
  const user = useAuthStore((state) => state.user);
  const isAuthResolved = useAuthStore((state) => state.isAuthResolved);

  if (!isAuthResolved) return <LoadingSpinner message="Checking your session…" />;

  if (isAuthenticated && user) {
    // Only the identity check gates the app; PAN and bank come later.
    if (!isAccountReady(user)) return <Navigate to="/verification" replace />;

    return <Navigate to="/dashboard" replace />;
  }

  return <Outlet />;
}

export default PublicRoute;
