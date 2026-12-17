import { ModerationPage } from "./pages/admin/ModerationPage";
import { Navigate, Route, Routes } from "react-router";
import { DashboardLayout } from "./components/layout/DashboardLayout";
import { PublicLayout } from "./components/layout/PublicLayout";
import { GuestRoute, ProtectedRoute } from "./components/routing/Guards";
import { AdminCompaniesPage } from "./pages/admin/AdminCompaniesPage";
import { AdminDashboard } from "./pages/admin/AdminDashboard";
import { AdminJobsPage } from "./pages/admin/AdminJobsPage";
import { AdminUsersPage } from "./pages/admin/AdminUsersPage";
import { AuthPage } from "./pages/auth/AuthPage";
import { ForgotPasswordPage } from "./pages/auth/ForgotPasswordPage";
import { EmployerApplicantsPage } from "./pages/employer/EmployerApplicantsPage";
import { ApplicationDetailPage } from "./pages/employer/ApplicationDetailPage";
import { EmployerDashboard } from "./pages/employer/EmployerDashboard";
import { WorkerOverviewPage } from "./pages/employer/WorkerOverviewPage";
import { NotFoundPage, ServerErrorPage } from "./pages/ErrorPages";
import { JobDetailsPage } from "./pages/JobDetailsPage";
import { JobsPage } from "./pages/JobsPage";
import { LandingPage } from "./pages/LandingPage";
import { MessagesPage } from "./pages/MessagesPage";
import { SettingsPage } from "./pages/SettingsPage";
import { SupportChatPage } from "./pages/support/SupportChatPage";
import { InProgressPage } from "./pages/super-admin/InProgressPage";
import { SuperAdminOverview } from "./pages/super-admin/SuperAdminOverview";
import { UserRoleManagementPage } from "./pages/super-admin/UserRoleManagementPage";
import { ApplicationsPage } from "./pages/worker/ApplicationsPage";
import { WorkerDashboard } from "./pages/worker/WorkerDashboard";
import { WorkerProfilePage } from "./pages/worker/WorkerProfilePage";
import { AdminReportsPage } from "./pages/admin/AdminReportsPage";
import { EditJobPage, PostJobPage } from "./pages/employer/PostJobPage";
import { SuperAdminEmployersPage } from "./pages/super-admin/SuperAdminEmployersPage";
import { CategoriesPage } from "./pages/super-admin/CategoriesPage";
import { AuditLogsPage } from "./pages/super-admin/AuditLogsPage";
import { SystemSettingsPage } from "./pages/super-admin/SystemSettingsPage";

export default function App() {
  return (
    <Routes>
      <Route element={<PublicLayout />}>
        <Route path="/" element={<LandingPage />} />
        <Route path="/jobs" element={<JobsPage />} />
        <Route path="/jobs/:id" element={<JobDetailsPage />} />
        <Route path="/500" element={<ServerErrorPage />} />
      </Route>

      <Route element={<GuestRoute />}>
        <Route path="/login" element={<AuthPage mode="login" />} />
        <Route path="/register" element={<AuthPage mode="register" />} />
        <Route path="/forgot-password" element={<ForgotPasswordPage />} />
      </Route>

      <Route element={<ProtectedRoute roles={["worker"]} />}>
        <Route element={<DashboardLayout />}>
          <Route path="/worker" element={<WorkerDashboard />} />
          <Route path="/worker/profile" element={<WorkerProfilePage />} />
          <Route path="/worker/applications" element={<ApplicationsPage />} />
          <Route path="/worker/settings" element={<SettingsPage />} />
          <Route path="/worker/support" element={<SupportChatPage />} />
        </Route>
      </Route>

      <Route element={<ProtectedRoute roles={["employer"]} />}>
        <Route element={<DashboardLayout />}>
          <Route path="/employer" element={<EmployerDashboard />} />
          <Route path="/employer/jobs/new" element={<PostJobPage />} />
          <Route path="/employer/jobs/:id/edit" element={<EditJobPage />} />
          <Route
            path="/employer/applicants"
            element={<EmployerApplicantsPage />}
          />
          <Route
            path="/employer/applications/:applicationId"
            element={<ApplicationDetailPage />}
          />
          <Route
            path="/employer/workers/:userId"
            element={<WorkerOverviewPage />}
          />
          <Route path="/employer/settings" element={<SettingsPage />} />
          <Route path="/employer/support" element={<SupportChatPage />} />
        </Route>
      </Route>

      <Route element={<ProtectedRoute roles={["admin", "superAdmin"]} />}>
        <Route element={<DashboardLayout />}>
          <Route path="/admin" element={<AdminDashboard />} />
          <Route path="/admin/users" element={<AdminUsersPage />} />
          <Route path="/admin/companies" element={<AdminCompaniesPage />} />
          <Route path="/admin/jobs" element={<AdminJobsPage />} />
          <Route path="/admin/settings" element={<SettingsPage />} />
          <Route path="/admin/jobs" element={<AdminJobsPage />} />
          <Route path="/admin/reports" element={<AdminReportsPage />} />
          <Route path="/admin/moderation" element={<ModerationPage />} />
        </Route>
      </Route>

      <Route element={<ProtectedRoute roles={["superAdmin"]} />}>
        <Route element={<DashboardLayout />}>
          <Route path="/super-admin" element={<SuperAdminOverview />} />
          <Route
            path="/super-admin/users"
            element={<UserRoleManagementPage />}
          />
          <Route
            path="/super-admin/employers"
            element={<SuperAdminEmployersPage />}
          />
          <Route
            path="/super-admin/jobs"
            element={<InProgressPage pageKey="jobs" />}
          />
          <Route path="/super-admin/categories" element={<CategoriesPage />} />
          <Route path="/super-admin/reports" element={<AdminReportsPage />} />
          <Route path="/super-admin/audit-logs" element={<AuditLogsPage />} />
          <Route
            path="/super-admin/settings"
            element={<SystemSettingsPage />}
          />
        </Route>
      </Route>

      <Route element={<ProtectedRoute />}>
        <Route element={<DashboardLayout />}>
          <Route path="/messages" element={<MessagesPage />} />
        </Route>
      </Route>

      <Route path="/dashboard" element={<Navigate to="/" replace />} />
      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  );
}
