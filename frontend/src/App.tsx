import React from 'react';
import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { AuthProvider, useAuth, UserRoleType } from './context/AuthContext';
import { ThemeProvider } from './context/ThemeContext';
import { PublicLayout } from './components/layout/AppShell';
import { ModernAppShell } from './components/layout/ModernAppShell';
import { Toaster } from './components/ui/sonner';
import { ErrorBoundary } from './components/common/ErrorBoundary';

// Public Pages
import { LandingPage } from './pages/public/LandingPage';
import { CentralLibraryPage } from './pages/public/CentralLibraryPage';
import { LibraryItemDetailPage } from './pages/public/LibraryItemDetailPage';
import { ExplorePage } from './pages/public/ExplorePage';
import { LoginPage } from './pages/public/LoginPage';
import { AcceptInvitationPage } from './pages/public/AcceptInvitationPage';

// Student Pages
import { DashboardPage } from './pages/student/DashboardPage';
import { CoursesPage } from './pages/student/CoursesPage';
import { CourseDetailPage } from './pages/student/CourseDetailPage';
import { CourseLearningSpacePage } from './pages/student/CourseLearningSpacePage';
import { AssignmentsPage } from './pages/student/AssignmentsPage';
import { AssignmentDetailPage } from './pages/student/AssignmentDetailPage';
import { ExamsPage } from './pages/student/ExamsPage';
import { ExercisesPage } from './pages/student/ExercisesPage';
import { SelfPacedPage } from './pages/student/SelfPacedPage';
import { InteractiveSimulationsPage } from './pages/student/InteractiveSimulationsPage';
import { LabWorkspacePage } from './pages/student/LabWorkspacePage';
import { SessionsPage } from './pages/student/SessionsPage';
import { ProgressPage } from './pages/student/ProgressPage';
import { ProfilePage } from './pages/student/ProfilePage';
import { NotificationsPage } from './pages/student/NotificationsPage';

// Instructor & Admin Pages
import { InstructorDashboardPage } from './pages/instructor/InstructorDashboardPage';
import { InstructorProposalsPage } from './pages/instructor/InstructorProposalsPage';
import { CourseWorkspaceLayout } from './components/layout/CourseWorkspaceLayout';
import { CourseDashboardPage } from './pages/instructor/course/CourseDashboardPage';
import { CourseLabsPage } from './pages/instructor/course/CourseLabsPage';
import { CourseSettingsPage } from './pages/instructor/course/CourseSettingsPage';
import { CourseStudentsPage } from './pages/instructor/course/CourseStudentsPage';
import { CourseActivitiesPage } from './pages/instructor/course/CourseActivitiesPage';
import { CourseReportsPage } from './pages/instructor/course/CourseReportsPage';
import { AdminDashboardPage } from './pages/admin/AdminDashboardPage';
import { UniversityStudentsPage } from './pages/admin/UniversityStudentsPage';
import { UniversitiesListPage } from './pages/admin/UniversitiesListPage';
import { UniversityDetailPage } from './pages/admin/UniversityDetailPage';
import { UniversitySettingsPage } from './pages/admin/UniversitySettingsPage';

// Dev Preview Page (Isolated)
import { NavigationPreviewPage } from './pages/dev/NavigationPreviewPage';
import { LabPreviewPage } from './pages/dev/LabPreviewPage';

import { Loader2 } from 'lucide-react';

const ProtectedRoute: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { isAuthenticated, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="min-h-screen bg-navy-950 flex flex-col items-center justify-center gap-3">
        <Loader2 className="w-8 h-8 text-cyber-cyan animate-spin" />
        <span className="text-xs text-gray-400 font-mono">التحقق من جلسة المستخدم...</span>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  return <>{children}</>;
};

const RoleRoute: React.FC<{
  allowedRoles: UserRoleType[];
  children: React.ReactNode;
}> = ({ allowedRoles, children }) => {
  const { primaryRole, homePath } = useAuth();

  if (!allowedRoles.includes(primaryRole)) {
    return <Navigate to={homePath} replace />;
  }

  return <>{children}</>;
};

export const App: React.FC = () => {
  return (
    <ThemeProvider>
      <AuthProvider>
        <BrowserRouter>
          <ErrorBoundary>
            <Toaster position="top-left" richColors closeButton />
            <Routes>
              {/* Public Routes (Accessible by Visitors & Students) */}
              <Route element={<PublicLayout />}>
                <Route path="/" element={<LandingPage />} />
                <Route path="/library" element={<CentralLibraryPage />} />
                <Route path="/library/:itemId" element={<LibraryItemDetailPage />} />
                <Route path="/courses/:courseId" element={<CourseDetailPage />} />
                <Route path="/explore" element={<ExplorePage />} />
                <Route path="/login" element={<LoginPage />} />
                <Route path="/accept-invitation" element={<AcceptInvitationPage />} />
              </Route>

              {/* Student & Protected Routes */}
              <Route
                element={
                  <ProtectedRoute>
                    <ModernAppShell />
                  </ProtectedRoute>
                }
              >
              {/* Student Routes — مخصصة للطالب فقط */}
              <Route path="/student" element={<RoleRoute allowedRoles={['student']}><Navigate to="/student/dashboard" replace /></RoleRoute>} />
              <Route path="/student/dashboard" element={<RoleRoute allowedRoles={['student']}><DashboardPage /></RoleRoute>} />
              <Route path="/student/courses" element={<RoleRoute allowedRoles={['student']}><CoursesPage /></RoleRoute>} />
              <Route path="/student/courses/:courseId" element={<RoleRoute allowedRoles={['student']}><CourseDetailPage /></RoleRoute>} />
              <Route path="/student/courses/:courseId/learn" element={<RoleRoute allowedRoles={['student']}><CourseLearningSpacePage /></RoleRoute>} />
              <Route path="/student/self-paced" element={<RoleRoute allowedRoles={['student']}><SelfPacedPage /></RoleRoute>} />
              <Route path="/student/progress" element={<RoleRoute allowedRoles={['student']}><ProgressPage /></RoleRoute>} />
              <Route path="/student/notifications" element={<RoleRoute allowedRoles={['student']}><NotificationsPage /></RoleRoute>} />
              <Route path="/student/profile" element={<RoleRoute allowedRoles={['student']}><ProfilePage /></RoleRoute>} />
              <Route path="/student/workspace/:sessionId" element={<RoleRoute allowedRoles={['student']}><LabWorkspacePage /></RoleRoute>} />

              {/* Backward Compatibility Redirects & Deep Links */}
              <Route path="/student/assignments" element={<RoleRoute allowedRoles={['student']}><Navigate to="/student/courses" replace /></RoleRoute>} />
              <Route path="/student/assignments/:assignmentId" element={<RoleRoute allowedRoles={['student']}><AssignmentDetailPage /></RoleRoute>} />
              <Route path="/student/labs" element={<RoleRoute allowedRoles={['student']}><Navigate to="/student/dashboard" replace /></RoleRoute>} />
              <Route path="/student/exams" element={<RoleRoute allowedRoles={['student']}><ExamsPage /></RoleRoute>} />
              <Route path="/student/exercises" element={<RoleRoute allowedRoles={['student']}><ExercisesPage /></RoleRoute>} />
              <Route path="/student/simulations" element={<RoleRoute allowedRoles={['student']}><InteractiveSimulationsPage /></RoleRoute>} />

              {/* Instructor Routes — مخصصة لعضو هيئة التدريس فقط */}
              <Route path="/instructor" element={<RoleRoute allowedRoles={['instructor']}><InstructorDashboardPage /></RoleRoute>} />
              <Route path="/instructor/proposals" element={<RoleRoute allowedRoles={['instructor']}><InstructorProposalsPage /></RoleRoute>} />
              <Route path="/instructor/courses/:courseId" element={<RoleRoute allowedRoles={['instructor']}><CourseWorkspaceLayout /></RoleRoute>}>
                <Route index element={<CourseDashboardPage />} />
                <Route path="labs" element={<CourseLabsPage />} />
                <Route path="students" element={<CourseStudentsPage />} />
                <Route path="activities" element={<CourseActivitiesPage />} />
                <Route path="reports" element={<CourseReportsPage />} />
                <Route path="settings" element={<CourseSettingsPage />} />
                <Route path="progress" element={<Navigate to="../reports" replace />} />
              </Route>

              {/* Admin Routes — مخصصة لمدير المنصة ومسؤول الجامعة */}
              <Route path="/admin-portal" element={<RoleRoute allowedRoles={['platform_admin']}><AdminDashboardPage /></RoleRoute>} />
              <Route path="/admin/universities" element={<RoleRoute allowedRoles={['platform_admin']}><UniversitiesListPage /></RoleRoute>} />
              <Route path="/admin/universities/:universityId" element={<RoleRoute allowedRoles={['platform_admin']}><UniversityDetailPage /></RoleRoute>} />
              <Route path="/university/students" element={<RoleRoute allowedRoles={['platform_admin', 'university_admin']}><UniversityStudentsPage /></RoleRoute>} />
              <Route path="/university/settings" element={<RoleRoute allowedRoles={['platform_admin', 'university_admin']}><UniversitySettingsPage /></RoleRoute>} />
            </Route>

            {/* Dev Preview Routes (Isolated) */}
            <Route path="/dev/navigation-preview" element={<NavigationPreviewPage />} />
            <Route path="/dev/lab-preview" element={<LabPreviewPage />} />

            {/* Fallback */}
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </ErrorBoundary>
      </BrowserRouter>
    </AuthProvider>
  </ThemeProvider>
  );
};

export default App;
