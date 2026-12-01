import React, { useEffect, useState } from 'react';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { AuthLayout } from '../components/AuthLayout';
import { PasswordStrengthField } from '../components/PasswordStrengthField';
import { useAuth } from '../context/AuthContext';
import { ApiError, apiRequest } from '../services/apiClient';

export const ResetPasswordPage: React.FC = () => {
  const { isAuthenticated } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const [email, setEmail] = useState(() => searchParams.get('email') ?? '');
  const [token, setToken] = useState(() => searchParams.get('token') ?? '');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [showConfirm, setShowConfirm] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    document.title = 'Choose New Password - StudyCord';
  }, []);

  if (isAuthenticated) {
    return <Navigate to="/" replace />;
  }

  const passwordsMatch = Boolean(confirmNewPassword) && newPassword === confirmNewPassword;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    if (!email.trim() || !token.trim()) {
      setErrorMessage('Email address and reset token are required.');
      return;
    }
    if (newPassword.length < 8) {
      setErrorMessage('New password must be at least 8 characters long.');
      return;
    }
    if (newPassword !== confirmNewPassword) {
      setErrorMessage('The passwords do not match.');
      return;
    }

    setSubmitting(true);
    try {
      await apiRequest('/api/auth/reset-password', {
        method: 'POST',
        skipAuth: true,
        body: JSON.stringify({
          email: email.trim(),
          token: token.trim(),
          newPassword,
          confirmNewPassword,
        }),
      });
      navigate('/login', {
        replace: true,
        state: {
          authNotice: 'Your password has been reset successfully. You can now sign in with your new password.',
        },
      });
    } catch (err) {
      setErrorMessage(
        err instanceof ApiError
          ? err.message
          : 'Could not reset your password. The link may have expired.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthLayout>
      <div className="auth-card auth-card-wide">
        <div className="auth-card-header">
          <div className="auth-badge">PASSWORD RESET</div>
          <h1 className="auth-title">Set a new password</h1>
          <p className="auth-subtitle">Choose a strong new password for your StudyCord account.</p>
        </div>

        {errorMessage && (
          <div className="profile-alert profile-alert-error auth-alert" id="resetErrorAlert" role="alert">
            <span>⚠️</span>
            <span>{errorMessage}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="auth-form" noValidate>
          <div className="form-group">
            <label htmlFor="resetEmail" className="form-label">
              EMAIL ADDRESS *
            </label>
            <div className="input-with-icon">
              <span className="input-icon">✉️</span>
              <input
                id="resetEmail"
                type="email"
                className="form-control-dark"
                placeholder="e.g. student@school.edu"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>
          </div>

          <div className="form-group">
            <label htmlFor="resetToken" className="form-label">
              RESET CODE *
            </label>
            <div className="input-with-icon">
              <span className="input-icon">🔑</span>
              <input
                id="resetToken"
                type="text"
                className="form-control-dark"
                placeholder="Paste your email reset token"
                autoComplete="off"
                value={token}
                onChange={(e) => setToken(e.target.value)}
              />
            </div>
          </div>

          <PasswordStrengthField
            id="resetNewPassword"
            label="NEW PASSWORD *"
            value={newPassword}
            onChange={setNewPassword}
          />

          <div className="form-group">
            <label htmlFor="resetConfirmPassword" className="form-label">
              CONFIRM NEW PASSWORD *
            </label>
            <div className="input-with-icon input-with-toggle">
              <span className="input-icon">🛡️</span>
              <input
                id="resetConfirmPassword"
                type={showConfirm ? 'text' : 'password'}
                className="form-control-dark"
                placeholder="Repeat your new password"
                autoComplete="new-password"
                value={confirmNewPassword}
                onChange={(e) => setConfirmNewPassword(e.target.value)}
              />
              <button
                type="button"
                className="password-toggle-btn"
                onClick={() => setShowConfirm((prev) => !prev)}
                title="Show/hide password"
                aria-label="Show or hide confirm password"
              >
                {showConfirm ? '🙈' : '👁️'}
              </button>
            </div>
            {confirmNewPassword && (
              <span
                id="matchHint"
                className="form-hint"
                style={{ color: passwordsMatch ? '#34d399' : '#f87171' }}
              >
                {passwordsMatch ? '✓ Passwords match' : 'Passwords do not match yet'}
              </span>
            )}
          </div>

          <button
            type="submit"
            id="btnResetSubmit"
            className="btn-save-profile auth-submit-btn"
            disabled={submitting}
          >
            <span>{submitting ? 'Updating...' : 'Update password'}</span>
            <span>✓</span>
          </button>
        </form>

        <div className="auth-card-footer">
          <span>Back to</span>
          <Link to="/login" className="auth-switch-link">
            Sign In
          </Link>
        </div>
      </div>
    </AuthLayout>
  );
};
