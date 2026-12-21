import React, { Suspense, useEffect } from 'react';
import { createBrowserRouter, Navigate, useRouteError } from 'react-router-dom';
import AdminLayout from '../layouts/AdminLayout';
import EmployeeLayout from '../layouts/EmployeeLayout';
import AdminProtectedRoute from '../components/auth/AdminProtectedRoute';
import EmployeeProtectedRoute from '../components/auth/EmployeeProtectedRoute';
import { attemptChunkReload, isChunkLoadError, lazyWithRetry } from '../utils/chunkRecovery';

// Clean Error Boundary for route & lazy chunk recovery
function RouteErrorBoundary() {
  const error = useRouteError();
  const isChunkErr = isChunkLoadError(error);

  useEffect(() => {
    if (isChunkErr) {
      attemptChunkReload();
    }
  }, [isChunkErr]);

  return (
    <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
      <div className="max-w-md w-full bg-white rounded-2xl shadow-lg border border-slate-200 p-6 text-center space-y-4">
        <div className="w-12 h-12 rounded-2xl bg-sky-50 text-[#0f4c81] mx-auto flex items-center justify-center font-extrabold text-xl border border-sky-100">
          DS
        </div>
        <div className="space-y-1.5">
          <h2 className="text-lg font-bold text-slate-900">
            {isChunkErr ? 'New Update Available' : 'Something went wrong'}
          </h2>
          <p className="text-sm text-slate-600">
            {isChunkErr
              ? 'A newer version of DS Projects was deployed. Click below to load the latest version.'
              : 'An unexpected error occurred while loading this page.'}
          </p>
        </div>
        <button
          type="button"
          onClick={() => window.location.reload()}
          className="w-full py-2.5 px-4 rounded-xl bg-[#0f4c81] hover:bg-[#0c3c66] text-white text-sm font-semibold transition cursor-pointer"
        >
          Reload Page
        </button>
      </div>
    </div>
  );
}

// Lightweight route fallback spinner
function PageLoader() {
  return (
    <div className="min-h-[60vh] flex items-center justify-center">
      <div className="flex flex-col items-center gap-3">
        <div className="w-9 h-9 rounded-full border-4 border-slate-200 border-t-[#E63946] animate-spin" />
        <p className="text-xs font-semibold text-slate-500 tracking-wide">Loading module...</p>
      </div>
    </div>
  );
}

function withSuspense(Component, props = {}) {
  return (
    <Suspense fallback={<PageLoader />}>
      <Component {...props} />
    </Suspense>
  );
}

// Auth & Public Pages (Lazy Loaded with Chunk Retry)
const AdminLogin = lazyWithRetry(() => import('../pages/auth/AdminLogin'));
const EmployeeLogin = lazyWithRetry(() => import('../pages/auth/EmployeeLogin'));
const EmployeeForgotPassword = lazyWithRetry(() => import('../pages/auth/EmployeeForgotPassword'));
const AccountActivation = lazyWithRetry(() => import('../pages/auth/AccountActivation'));
const JobApplication = lazyWithRetry(() => import('../pages/public/JobApplication'));

// Admin Pages (Lazy Loaded with Chunk Retry)
const AdminDashboard = lazyWithRetry(() => import('../pages/admin/Dashboard'));
const Employees = lazyWithRetry(() => import('../pages/admin/Employees'));
const AddEmployee = lazyWithRetry(() => import('../pages/admin/AddEmployee'));
const EmployeeDetail = lazyWithRetry(() => import('../pages/admin/EmployeeDetail'));
const Agencies = lazyWithRetry(() => import('../pages/admin/Agencies'));
const AddAgency = lazyWithRetry(() => import('../pages/admin/AddAgency'));
const JobApplications = lazyWithRetry(() => import('../pages/admin/JobApplications'));

// Onboarding Module Pages (Lazy Loaded with Chunk Retry)
const Onboarding = lazyWithRetry(() => import('../pages/admin/Onboarding'));
const PendingOnboarding = lazyWithRetry(() => import('../pages/admin/PendingOnboarding'));
const CreateJobOffer = lazyWithRetry(() => import('../pages/admin/CreateJobOffer'));
const OfferLetters = lazyWithRetry(() => import('../pages/admin/OfferLetters'));
const OnboardingDetail = lazyWithRetry(() => import('../pages/admin/OnboardingDetail'));
const TemplateManager = lazyWithRetry(() => import('../pages/admin/TemplateManager'));
const EmailHistory = lazyWithRetry(() => import('../pages/admin/EmailHistory'));

const WorkManagement = lazyWithRetry(() => import('../pages/admin/WorkManagement'));
const Attendance = lazyWithRetry(() => import('../pages/admin/Attendance'));
const LeaveManagement = lazyWithRetry(() => import('../pages/admin/LeaveManagement'));
const Reports = lazyWithRetry(() => import('../pages/admin/Reports'));
const AdminNotifications = lazyWithRetry(() => import('../pages/admin/Notifications'));
const Settings = lazyWithRetry(() => import('../pages/admin/Settings'));

// Employee Pages (Lazy Loaded with Chunk Retry)
const EmployeeDashboard = lazyWithRetry(() => import('../pages/employee/Dashboard'));
const EmployeeProfile = lazyWithRetry(() => import('../pages/employee/Profile'));
const MyWork = lazyWithRetry(() => import('../pages/employee/MyWork'));
const FieldDataCollector = lazyWithRetry(() => import('../pages/employee/FieldDataCollector'));
const EmployeeAttendance = lazyWithRetry(() => import('../pages/employee/Attendance'));
const EmployeeLeaves = lazyWithRetry(() => import('../pages/employee/Leaves'));
const Documents = lazyWithRetry(() => import('../pages/employee/Documents'));
const EmployeeNotifications = lazyWithRetry(() => import('../pages/employee/Notifications'));
const EmployeeSettings = lazyWithRetry(() => import('../pages/employee/Settings'));

const router = createBrowserRouter([
  {
    path: '/',
    errorElement: <RouteErrorBoundary />,
    element: (() => {
      const hostname = window.location.hostname;
      if (hostname.includes('candidate') || hostname.includes('employee')) {
        return <Navigate to="/employee/login" replace />;
      }
      return <Navigate to="/admin/login" replace />;
    })(),
  },
  {
    path: '/admin/login',
    element: withSuspense(AdminLogin, { portalRole: 'admin' }),
    errorElement: <RouteErrorBoundary />,
  },
  {
    path: '/hr/login',
    element: withSuspense(AdminLogin, { portalRole: 'hr' }),
    errorElement: <RouteErrorBoundary />,
  },
  {
    path: '/operator/login',
    element: withSuspense(AdminLogin, { portalRole: 'operator' }),
    errorElement: <RouteErrorBoundary />,
  },
  {
    path: '/employee/login',
    element: withSuspense(EmployeeLogin),
    errorElement: <RouteErrorBoundary />,
  },
  {
    path: '/employee/forgot-password',
    element: withSuspense(EmployeeForgotPassword),
    errorElement: <RouteErrorBoundary />,
  },
  {
    path: '/activate-account',
    element: withSuspense(AccountActivation),
    errorElement: <RouteErrorBoundary />,
  },
  {
    path: '/apply',
    element: withSuspense(JobApplication),
    errorElement: <RouteErrorBoundary />,
  },
  {
    path: '/job-application',
    element: withSuspense(JobApplication),
    errorElement: <RouteErrorBoundary />,
  },
  {
    path: '/careers',
    element: withSuspense(JobApplication),
    errorElement: <RouteErrorBoundary />,
  },

  // ── Admin Portal (ALL routes protected) ──────────────────────
  {
    path: '/admin',
    errorElement: <RouteErrorBoundary />,
    element: (
      <AdminProtectedRoute>
        <AdminLayout />
      </AdminProtectedRoute>
    ),
    children: [
      { path: '', element: <Navigate to="/admin/dashboard" replace /> },
      { path: 'dashboard', element: withSuspense(AdminDashboard) },
      { path: 'employees', element: withSuspense(Employees) },
      { path: 'employees/add', element: withSuspense(AddEmployee) },
      { path: 'employees/edit/:id', element: withSuspense(AddEmployee) },
      { path: 'employees/:id', element: withSuspense(EmployeeDetail) },

      // Agencies routes
      { path: 'agencies', element: withSuspense(Agencies) },
      { path: 'agencies/add', element: withSuspense(AddAgency) },
      { path: 'agencies/edit/:id', element: withSuspense(AddAgency) },

      // Onboarding routes
      { path: 'onboarding', element: withSuspense(Onboarding) },
      { path: 'onboarding/pending', element: withSuspense(PendingOnboarding) },
      { path: 'onboarding/create', element: withSuspense(CreateJobOffer) },
      { path: 'onboarding/templates', element: withSuspense(TemplateManager) },
      { path: 'onboarding/email-history', element: withSuspense(EmailHistory) },
      { path: 'onboarding/:id', element: withSuspense(OnboardingDetail) },

      // Offers routes
      { path: 'offers', element: withSuspense(OfferLetters) },
      { path: 'offers/create', element: withSuspense(CreateJobOffer) },
      { path: 'offers/:id', element: withSuspense(OnboardingDetail) },

      // Job Applications route
      { path: 'applications', element: withSuspense(JobApplications) },

      { path: 'work', element: withSuspense(WorkManagement) },
      { path: 'attendance', element: withSuspense(Attendance) },
      { path: 'leaves', element: withSuspense(LeaveManagement) },
      { path: 'reports', element: withSuspense(Reports) },
      { path: 'notifications', element: withSuspense(AdminNotifications) },
      { path: 'settings', element: withSuspense(Settings) },
    ],
  },

  // ── HR Portal (All Admin modules EXCEPT Add Employee) ─────────
  {
    path: '/hr',
    errorElement: <RouteErrorBoundary />,
    element: (
      <AdminProtectedRoute allowedRoles={['admin', 'hr']} loginPath="/hr/login">
        <AdminLayout />
      </AdminProtectedRoute>
    ),
    children: [
      { path: '', element: <Navigate to="/hr/dashboard" replace /> },
      { path: 'dashboard', element: withSuspense(AdminDashboard) },
      { path: 'employees', element: withSuspense(Employees) },
      { path: 'employees/edit/:id', element: withSuspense(AddEmployee) },
      { path: 'employees/:id', element: withSuspense(EmployeeDetail) },

      { path: 'agencies', element: withSuspense(Agencies) },
      { path: 'agencies/add', element: withSuspense(AddAgency) },
      { path: 'agencies/edit/:id', element: withSuspense(AddAgency) },

      { path: 'onboarding', element: withSuspense(Onboarding) },
      { path: 'onboarding/pending', element: withSuspense(PendingOnboarding) },
      { path: 'onboarding/create', element: withSuspense(CreateJobOffer) },
      { path: 'onboarding/templates', element: withSuspense(TemplateManager) },
      { path: 'onboarding/email-history', element: withSuspense(EmailHistory) },
      { path: 'onboarding/:id', element: withSuspense(OnboardingDetail) },

      { path: 'offers', element: withSuspense(OfferLetters) },
      { path: 'offers/create', element: withSuspense(CreateJobOffer) },
      { path: 'offers/:id', element: withSuspense(OnboardingDetail) },

      { path: 'applications', element: withSuspense(JobApplications) },

      { path: 'work', element: withSuspense(WorkManagement) },
      { path: 'attendance', element: withSuspense(Attendance) },
      { path: 'leaves', element: withSuspense(LeaveManagement) },
      { path: 'reports', element: withSuspense(Reports) },
      { path: 'notifications', element: withSuspense(AdminNotifications) },
      { path: 'settings', element: withSuspense(Settings) },
    ],
  },

  // ── Computer Operator Portal (ONLY Daily Work Assigning & Views)
  {
    path: '/operator',
    errorElement: <RouteErrorBoundary />,
    element: (
      <AdminProtectedRoute allowedRoles={['admin', 'operator']} loginPath="/operator/login">
        <AdminLayout />
      </AdminProtectedRoute>
    ),
    children: [
      { path: '', element: <Navigate to="/operator/work" replace /> },
      { path: 'work', element: withSuspense(WorkManagement) },
    ],
  },

  // ── Employee Portal (ALL routes protected) ───────────────────
  {
    path: '/employee',
    errorElement: <RouteErrorBoundary />,
    element: (
      <EmployeeProtectedRoute>
        <EmployeeLayout />
      </EmployeeProtectedRoute>
    ),
    children: [
      { path: '', element: <Navigate to="/employee/dashboard" replace /> },
      { path: 'dashboard', element: withSuspense(EmployeeDashboard) },
      { path: 'profile', element: withSuspense(EmployeeProfile) },
      { path: 'work', element: withSuspense(MyWork) },
      { path: 'field-collector', element: withSuspense(FieldDataCollector) },
      { path: 'attendance', element: withSuspense(EmployeeAttendance) },
      { path: 'leaves', element: withSuspense(EmployeeLeaves) },
      { path: 'documents', element: withSuspense(Documents) },
      { path: 'notifications', element: withSuspense(EmployeeNotifications) },
      { path: 'settings', element: withSuspense(EmployeeSettings) },
    ],
  },
]);

export default router;
