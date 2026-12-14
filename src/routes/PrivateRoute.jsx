import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuthStore } from '@store/authStore';
import Layout from '@components/layout/Layout';
import LoadingSpinner from '@components/common/LoadingSpinner';
import { isAccountReady } from '@utils/account';

/**
 * Private Route Wrapper
 * Protects routes that require authentication
 * Redirects to login if not authenticated
 * Redirects to verification if not fully verified
 */
function PrivateRoute() {
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated);
  const isAuthResolved = useAuthStore((state) => state.isAuthResolved);
  const user = useAuthStore((state) => state.user);
  const location = useLocation();

  if (!isAuthResolved) {
    return <LoadingSpinner message="Restoring session..." />;
  }

  // 1) Not logged in
  if (!isAuthenticated) {
    // Remember the page, so signing in again after the session ran out lands back on it.
    try { sessionStorage.setItem('return-to', location.pathname + location.search); } catch { /* private mode */ }
    return <Navigate to="/login" replace />;
  }

  // 2) Until the identity is approved, only account setup opens.
  if (location.pathname !== "/verification" && user && !isAccountReady(user)) {
    return <Navigate to="/verification" replace />;
  }

  // 4) All good – render UI
  return (
    <Layout>
      <Outlet />
    </Layout>
  );
}

export default PrivateRoute;
