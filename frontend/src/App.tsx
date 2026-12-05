import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { DashboardLayout } from './components/Layout/DashboardLayout';
import { AuthProvider, useAuth } from './context/AuthContext';
import { AnalyticsPage } from './pages/AnalyticsPage';
import { DashboardOverviewPage } from './pages/DashboardOverviewPage';
import { DisabledLinkPage } from './pages/DisabledLinkPage';
import { LandingPage } from './pages/LandingPage';
import { LoginPage } from './pages/LoginPage';
import { MyBioLinkPage } from './pages/MyBioLinkPage';
import { PrivacyTermsPage } from './pages/PrivacyTermsPage';
import { RecoverAccountPage } from './pages/RecoverAccountPage';
import { RegisterPage } from './pages/RegisterPage';
import { SettingsPage } from './pages/SettingsPage';
import { VisitorGamePage } from './pages/VisitorGamePage';
import { VisitorsPage } from './pages/VisitorsPage';

function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth();
  if (loading) {
    return (
      <div className="min-h-screen bg-[#0B0B0F] flex items-center justify-center text-sm text-slate-400">
        Verifying session...
      </div>
    );
  }
  if (!user) {
    return <Navigate to="/login" replace />;
  }
  return <>{children}</>;
}

export function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<LandingPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/recover" element={<RecoverAccountPage />} />
          <Route path="/privacy" element={<PrivacyTermsPage />} />
          <Route path="/disabled" element={<DisabledLinkPage />} />
          <Route path="/u/:slug" element={<VisitorGamePage />} />

          <Route
            path="/dashboard"
            element={
              <ProtectedRoute>
                <DashboardLayout />
              </ProtectedRoute>
            }
          >
            <Route index element={<DashboardOverviewPage />} />
            <Route path="visitors" element={<VisitorsPage />} />
            <Route path="analytics" element={<AnalyticsPage />} />
            <Route path="link" element={<MyBioLinkPage />} />
            <Route path="settings" element={<SettingsPage />} />
          </Route>

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}

export default App;
