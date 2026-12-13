import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import PrivateRoute from './PrivateRoute';
import PublicRoute from './PublicRoute';
import React, { useEffect, useState } from 'react';
import Button from '@components/common/Button';
import Card from '@components/common/Card';

import { authApi } from '../api/authApi';
import { useAuthStore } from '@store/authStore';
import LoadingSpinner from '@components/common/LoadingSpinner';
import ErrorBoundary from '@components/common/ErrorBoundary';

// Pages are split per route: a partner on site loads the screen they opened, not the whole app.
const RegisterPage = React.lazy(() => import('@pages/auth/RegisterPage'));
const LoginPage = React.lazy(() => import('@pages/auth/LoginPage'));
const OTPPage = React.lazy(() => import('@pages/auth/OTPPage'));
const VerificationPage = React.lazy(() => import('@pages/verification/VerificationPage'));
const DashboardPage = React.lazy(() => import('@pages/dashboard/DashboardPage'));
const JobDetailPage = React.lazy(() => import('@pages/dashboard/JobDetailPage'));
const NotFoundPage = React.lazy(() => import('@pages/NotFoundPage'));
const ChecklistPage = React.lazy(() => import('@components/Checklist/ChecklistPage'));
const AttendancePage = React.lazy(() => import('../pages/AttendancePage'));
const RosterPage = React.lazy(() => import('@pages/roster/RosterPage'));
const SiteGRNPage = React.lazy(() => import('@pages/grn/SiteGRNPage'));
const RequisitePage = React.lazy(() => import('@pages/requisite/RequisitePage'));
const BucketPage = React.lazy(() => import('@pages/requisite/BucketPage'));
const ReviewPage = React.lazy(() => import('@pages/requisite/ReviewPage'));
const SubmitPage = React.lazy(() => import('@pages/requisite/SubmitPage'));
const HistoryPage = React.lazy(() => import('@pages/requisite/HistoryPage'));


function AppRoutes() {
  const [sessionError, setSessionError] = useState(false);
  const [sessionAttempt, setSessionAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    const { setUser, clearAuth, clearLegacyStorage } = useAuthStore.getState();
    clearLegacyStorage();
    // /me both verifies the session and returns the profile: one request, no cached identity.
    authApi.me().then((user) => {
      if (active) setUser(user);
    }).catch((error) => {
      if (!active) return;
      if (error.status === 401 || error.status === 403) clearAuth();
      else setSessionError(true);
    });
    return () => { active = false; };
  }, [sessionAttempt]);

  if (sessionError) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-background p-4">
        <Card className="w-full max-w-md" padding="p-6 space-y-4">
          <div role="alert">
          <h1 className="text-xl font-semibold">Could not connect</h1>
          <p>Check your internet connection, then try again. You do not need to register again.</p>
          </div>
          <Button onClick={() => { setSessionError(false); setSessionAttempt((attempt) => attempt + 1); }}>
            Try again
          </Button>
        </Card>
      </div>
    );
  }

  return (
    <ErrorBoundary>
    <BrowserRouter>
      <React.Suspense fallback={<LoadingSpinner message="Loading…" />}>
        <Routes>
        {/* Public Routes */}
        <Route element={<PublicRoute />}>
          <Route path="/register" element={<RegisterPage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/verify-otp" element={<OTPPage />} />
        </Route>

        {/* Private Routes */}
        <Route element={<PrivateRoute />}>
          <Route path="/verification" element={<VerificationPage />} />
          <Route path="/dashboard" element={<DashboardPage />} />
          <Route path="/dashboard/jobs/:id" element={<JobDetailPage />} />
          <Route
            path="/dashboard/jobs/:jobId/checklist/:checklistId"
            element={<ChecklistPage />}
          />
          <Route path="/attendance" element={<AttendancePage />} />
          <Route path="/roster" element={<RosterPage />} />
          <Route path="/grn" element={<SiteGRNPage />} />
          <Route path="/requisite" element={<RequisitePage />} />
          <Route path="/requisite/bucket" element={<BucketPage />} />
          <Route path="/requisite/review" element={<ReviewPage />} />
          <Route path="/requisite/submit" element={<SubmitPage />} />
          <Route path="/requisite/history" element={<HistoryPage />} />
          <Route path="/daily-report" element={<Navigate to="/attendance" replace />} />
        </Route>

        {/* Default Redirect */}
        <Route path="/" element={<Navigate to="/login" replace />} />

        {/* 404 */}
        <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </React.Suspense>
    </BrowserRouter>
    </ErrorBoundary>
  );
}

export default AppRoutes;
