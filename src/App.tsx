import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AppLayout } from './components/AppLayout';
import { ProtectedRoute } from './components/ProtectedRoute';
import { AuthProvider } from './context/AuthContext';
import { AccessDeniedPage } from './pages/AccessDeniedPage';
import { AdminPage } from './pages/AdminPage';
import { CreateServerPage } from './pages/CreateServerPage';
import { ForgotPasswordPage } from './pages/ForgotPasswordPage';
import { FriendsPage } from './pages/FriendsPage';
import { HomePage } from './pages/HomePage';
import { InvitePage } from './pages/InvitePage';
import { LoginPage } from './pages/LoginPage';
import { ManageServerPage } from './pages/ManageServerPage';
import { ProfilePage } from './pages/ProfilePage';
import { RegisterPage } from './pages/RegisterPage';
import { ResetPasswordPage } from './pages/ResetPasswordPage';

export const App: React.FC = () => {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          {/* Public Auth Routes */}
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route path="/forgot-password" element={<ForgotPasswordPage />} />
          <Route path="/reset-password" element={<ResetPasswordPage />} />
          <Route path="/access-denied" element={<AccessDeniedPage />} />
          <Route path="/invite/:code" element={<InvitePage />} />

          {/* Backward-compatible route aliases from legacy Razor paths */}
          <Route path="/Account/Login" element={<Navigate to="/login" replace />} />
          <Route path="/Account/Register" element={<Navigate to="/register" replace />} />
          <Route path="/Account/ForgotPassword" element={<Navigate to="/forgot-password" replace />} />
          <Route path="/Account/ResetPassword" element={<Navigate to="/reset-password" replace />} />
          <Route path="/Account/AccessDenied" element={<Navigate to="/access-denied" replace />} />

          {/* Authenticated App Workspace */}
          <Route
            element={
              <ProtectedRoute>
                <AppLayout />
              </ProtectedRoute>
            }
          >
            <Route path="/" element={<HomePage />} />
            <Route path="/friends" element={<FriendsPage />} />
            <Route path="/Friends" element={<Navigate to="/friends" replace />} />
            <Route path="/profile" element={<ProfilePage />} />
            <Route path="/Profile" element={<Navigate to="/profile" replace />} />
            <Route path="/servers/create" element={<CreateServerPage />} />
            <Route path="/Servers/Create" element={<Navigate to="/servers/create" replace />} />
            <Route path="/servers/:serverId/manage" element={<ManageServerPage />} />
            <Route
              path="/admin"
              element={
                <ProtectedRoute requireAdmin>
                  <AdminPage />
                </ProtectedRoute>
              }
            />
            <Route path="/Admin" element={<Navigate to="/admin" replace />} />
          </Route>

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
};

export default App;
