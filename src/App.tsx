import { createBrowserRouter, RouterProvider, Navigate } from 'react-router-dom';
import { ProtectedRoute } from './components/ProtectedRoute';
import { ForcePasswordGuard } from './components/ForcePasswordGuard';
import { SessionInactivityManager } from './components/SessionInactivityManager';
import { DashboardLayout } from './components/layout/DashboardLayout';
import { LoginView } from './features/auth/LoginView';
import { ChangePasswordView } from './features/auth/ChangePasswordView';
import { LandingPage } from './features/home/LandingPage';
import { PlayerProfileView } from './features/players/PlayerProfileView';
import { UpdatePlayerProfile } from './features/players/UpdatePlayerProfile';
import { ParentsDirectory } from './features/parents/ParentsDirectory';
import { ParentChildrenRoster } from './features/parents/ParentChildrenRoster';
import { AcademicCalendar } from './features/calendar/AcademicCalendar';
import { PlayerRoster } from './features/players/PlayerRoster';
import { FinanceLedger } from './features/finance/FinanceLedger'; // ◄ 1. Import your ledger component here
import { InvoicesPage } from './features/finance/InvoicesPage';
import { InformationHubAdmin } from './features/admin/InformationHubAdmin';
import { CarouselManager } from './features/admin/CarouselManager';
import { TestimonialManager } from './features/admin/TestimonialManager';
import { WebsiteAnalytics } from './features/admin/WebsiteAnalytics';
import { AuditLogsPage } from './features/admin/AuditLogsPage';
import { MatchManagement } from './features/match/MatchManagement';
import { TeamPerformancePage } from './features/performance/TeamPerformancePage';
import { TrainingManagement } from './features/training/TrainingManagement';
import { PlayerDashboard } from './features/portal/PlayerDashboard';
import { ParentDashboard } from './features/portal/ParentDashboard';
import { StaffDirectory } from './features/staff/StaffDirectory';
import { ParentOnboardingPage } from './features/onboarding/ParentOnboardingPage';
import { ConsentFormsPage } from './features/onboarding/ConsentFormsPage';
import { CentresManagement } from './features/settings/CentresManagement';
import { AssessmentManagement } from './features/assessments/AssessmentManagement';
import { PhysicalDevelopmentManagement } from './features/physical/PhysicalDevelopmentManagement';
import { PlayerCvDirectoryPage } from './features/players/cv/PlayerCvDirectoryPage';
import { PlayerCvBuilderPage } from './features/players/cv/PlayerCvBuilderPage';
import { TermlyRankingsPage } from './features/rankings/TermlyRankingsPage';

const UnauthorizedView = () => (
  <div style={{ padding: 50, textAlign: 'center' }}>
    <h2>403 - Access Denied</h2>
  </div>
);

const router = createBrowserRouter([
  {
    element: <SessionInactivityManager />,
    children: [
  // Public Access Routes
  {
    path: '/',
    element: <LandingPage />,
  },
  {
    path: '/login',
    element: <LoginView />,
  },
  {
    path: '/onboarding/parent',
    element: <ParentOnboardingPage />,
  },
  {
    path: '/unauthorized',
    element: <UnauthorizedView />,
  },

  // Gatekeeping Route: Forced Password Reset
  {
    element: <ForcePasswordGuard />,
    children: [
      { path: '/change-password', element: <ChangePasswordView /> }
    ]
  },

  // Protected Core Layout Dashboard Routes
  {
    element: <ProtectedRoute />, // Validates active login session globally
    children: [
      {
        element: <ProtectedRoute allowedRoles={['ROLE_PLAYER']} />,
        children: [
          { path: '/portal/player', element: <PlayerDashboard /> }
        ]
      },
      {
        element: <ProtectedRoute allowedRoles={['ROLE_PARENT']} />,
        children: [
          { path: '/portal/parent', element: <ParentDashboard /> }
        ]
      },
      {
        element: <ProtectedRoute allowedRoles={['ROLE_ADMIN', 'ROLE_COACH', 'ROLE_DIRECTOR']} />,
        children: [
          {
            element: <DashboardLayout />, // Renders your clean side navbar shell
            children: [
              {
                path: '/dashboard',
                element: <Navigate to="/players/view" replace />, // Redirects base view straight to the roster
              },
              {
                path: '/players/register',
                element: <PlayerRoster openCreateOnLoad />,
              },
              {
                path: '/players/view',
                element: <PlayerRoster />,
              },
              {
                path: '/players/assessments',
                element: <AssessmentManagement />,
              },
              {
                path: '/players/physical-development',
                element: <PhysicalDevelopmentManagement />,
              },
              {
                path: '/players/profile/:playerId',
                element: <PlayerProfileView />,
              },
              {
                path: '/players/profile/edit/:playerId',
                element: <UpdatePlayerProfile />,
              },
              {
                path: '/dashboard/parents',
                element: <ParentsDirectory />,
              },
              {
                path: '/dashboard/parents/register',
                element: <ParentsDirectory openCreateOnLoad />,
              },
              {
                element: <ProtectedRoute allowedRoles={['ROLE_ADMIN', 'ROLE_DIRECTOR']} />,
                children: [
                  {
                    path: '/dashboard/parents/consent-forms',
                    element: <ConsentFormsPage />,
                  },
                  {
                    path: '/matches/performance',
                    element: <TeamPerformancePage />,
                  },
                ],
              },
              {
                path: '/dashboard/parents/:id',
                element: <ParentChildrenRoster />,
              },
              {
                path: '/parents/my-roster/:username',
                element: <ParentChildrenRoster />,
              },
              {
                path: '/settings/calendar',
                element: <AcademicCalendar />,
              },
              {
                path: '/settings/centres',
                element: <CentresManagement />,
              },
              {
                element: <ProtectedRoute allowedRoles={['ROLE_ADMIN']} />,
                children: [
                  {
                    path: '/players/cv-builder',
                    element: <PlayerCvDirectoryPage />,
                  },
                  {
                    path: '/players/cv-builder/:playerId',
                    element: <PlayerCvBuilderPage />,
                  },
                  {
                    path: '/settings/analytics',
                    element: <WebsiteAnalytics />,
                  },
                  {
                    path: '/settings/audit-logs',
                    element: <AuditLogsPage />,
                  },
                ],
              },
              {
                path: '/finance/ledger', 
                element: <FinanceLedger />,
              },
              {
                path: '/finance/invoices', 
                element: <InvoicesPage />,
              },
              {
                path: '/matches/dashboard', 
                element: <MatchManagement />, 
              },
              {
                path: '/rankings',
                element: <TermlyRankingsPage />,
              },
              {
                path: '/trainings/dashboard',
                element: <TrainingManagement />,
              },
              {
                path: '/info/news', 
                element: <InformationHubAdmin />,
              },
              {
                path: '/info/carousel',
                element: <CarouselManager />,
              },
              {
                path: '/info/testimonials',
                element: <TestimonialManager />,
              },
              {
                path: '/staff/view',
                element: <StaffDirectory />,
              },
              {
                path: '/staff/register',
                element: <StaffDirectory openCreateOnLoad />,
              },
            ],
          },
        ],
      },
      // Fallback route inside authentication window
      { path: '*', element: <Navigate to="/" replace /> }
    ],
  },
    ],
  },
]);

function App() {
  return <RouterProvider router={router} />;
}

export default App;