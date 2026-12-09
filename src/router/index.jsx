import React, { Suspense, lazy } from 'react';
import { createBrowserRouter, Navigate } from 'react-router-dom';
import AdminLayout from '../layouts/AdminLayout';
import EmployeeLayout from '../layouts/EmployeeLayout';
import AdminProtectedRoute from '../components/auth/AdminProtectedRoute';
import EmployeeProtectedRoute from '../components/auth/EmployeeProtectedRoute';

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

function withSuspense(Component) {
  return (
    <Suspense fallback={<PageLoader />}>
      <Component />
    </Suspense>
  );
}

// Auth & Public Pages (Lazy Loaded)
const AdminLogin = lazy(() => import('../pages/auth/AdminLogin'));
const EmployeeLogin = lazy(() => import('../pages/auth/EmployeeLogin'));
const EmployeeForgotPassword = lazy(() => import('../pages/auth/EmployeeForgotPassword'));
const AccountActivation = lazy(() => import('../pages/auth/AccountActivation'));
const JobApplication = lazy(() => import('../pages/public/JobApplication'));

// Admin Pages (Lazy Loaded)
const AdminDashboard = lazy(() => import('../pages/admin/Dashboard'));
const Employees = lazy(() => import('../pages/admin/Employees'));
const AddEmployee = lazy(() => import('../pages/admin/AddEmployee'));
const EmployeeDetail = lazy(() => import('../pages/admin/EmployeeDetail'));
const Agencies = lazy(() => import('../pages/admin/Agencies'));
const AddAgency = lazy(() => import('../pages/admin/AddAgency'));
const JobApplications = lazy(() => import('../pages/admin/JobApplications'));

// Onboarding Module Pages (Lazy Loaded)
const Onboarding = lazy(() => import('../pages/admin/Onboarding'));
const PendingOnboarding = lazy(() => import('../pages/admin/PendingOnboarding'));
const CreateJobOffer = lazy(() => import('../pages/admin/CreateJobOffer'));
const OfferLetters = lazy(() => import('../pages/admin/OfferLetters'));
const OnboardingDetail = lazy(() => import('../pages/admin/OnboardingDetail'));
const TemplateManager = lazy(() => import('../pages/admin/TemplateManager'));
const EmailHistory = lazy(() => import('../pages/admin/EmailHistory'));

const WorkManagement = lazy(() => import('../pages/admin/WorkManagement'));
const Attendance = lazy(() => import('../pages/admin/Attendance'));
const LeaveManagement = lazy(() => import('../pages/admin/LeaveManagement'));
const Reports = lazy(() => import('../pages/admin/Reports'));
const AdminNotifications = lazy(() => import('../pages/admin/Notifications'));
const Settings = lazy(() => import('../pages/admin/Settings'));

// Employee Pages (Lazy Loaded)
const EmployeeDashboard = lazy(() => import('../pages/employee/Dashboard'));
const EmployeeProfile = lazy(() => import('../pages/employee/Profile'));
const MyWork = lazy(() => import('../pages/employee/MyWork'));
const FieldDataCollector = lazy(() => import('../pages/employee/FieldDataCollector'));
const EmployeeAttendance = lazy(() => import('../pages/employee/Attendance'));
const EmployeeLeaves = lazy(() => import('../pages/employee/Leaves'));
const Documents = lazy(() => import('../pages/employee/Documents'));
const EmployeeNotifications = lazy(() => import('../pages/employee/Notifications'));
const EmployeeSettings = lazy(() => import('../pages/employee/Settings'));

const router = createBrowserRouter([
  {
    path: '/',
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
    element: withSuspense(AdminLogin),
  },
  {
    path: '/employee/login',
    element: withSuspense(EmployeeLogin),
  },
  {
    path: '/employee/forgot-password',
    element: withSuspense(EmployeeForgotPassword),
  },
  {
    path: '/activate-account',
    element: withSuspense(AccountActivation),
  },
  {
    path: '/apply',
    element: withSuspense(JobApplication),
  },
  {
    path: '/job-application',
    element: withSuspense(JobApplication),
  },
  {
    path: '/careers',
    element: withSuspense(JobApplication),
  },

  // ── Admin Portal (ALL routes protected) ──────────────────────
  {
    path: '/admin',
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

  // ── Employee Portal (ALL routes protected) ───────────────────
  {
    path: '/employee',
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
