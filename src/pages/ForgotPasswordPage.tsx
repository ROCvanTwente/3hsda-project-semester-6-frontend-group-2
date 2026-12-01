import React, { useEffect, useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { AuthLayout } from '../components/AuthLayout';
import { useAuth } from '../context/AuthContext';
import { ApiError, apiRequest } from '../services/apiClient';
import type { ForgotPasswordResponse } from '../types/api';

export const ForgotPasswordPage: React.FC = () => {
  const { isAuthenticated } = useAuth();
  const [email, setEmail] = useState('');
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [devInbox, setDevInbox] = useState<ForgotPasswordResponse['devInbox']>();
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    document.title = 'Forgot Password - StudyCord';
  }, []);

  if (isAuthenticated) {
    return <Navigate to="/" replace />;
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setSuccessMessage(null);
    setDevInbox(undefined);

    if (!email.trim()) {
      setErrorMessage('Please enter your email address.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await apiRequest<ForgotPasswordResponse>('/api/auth/forgot-password', {
        method: 'POST',
        skipAuth: true,
        body: JSON.stringify({ email: email.trim() }),
      });
      setSuccessMessage(
        res.message ||
          'If an account with that email address exists, password reset instructions have been sent.',
      );
      if (res.devInbox) {
        setDevInbox(res.devInbox);
      }
    } catch (err) {
      setErrorMessage(
        err instanceof ApiError
          ? err.message
          : 'The StudyCord server is temporarily unavailable. Please try again later.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthLayout>
      <div className="auth-card">
        <div className="auth-card-header">
          <div className="auth-badge">ACCOUNT RECOVERY</div>
          <h1 className="auth-title">Reset your password</h1>
          <p className="auth-subtitle">
            Enter the email address linked to your StudyCord account to receive password reset instructions.
          </p>
        </div>

        {successMessage && (
          <div className="profile-alert profile-alert-success auth-alert" id="forgotSuccessAlert">
            <span>✓</span>
            <span>{successMessage}</span>
          </div>
        )}

        {errorMessage && (
          <div className="profile-alert profile-alert-error auth-alert" id="forgotErrorAlert" role="alert">
            <span>⚠️</span>
            <span>{errorMessage}</span>
          </div>
        )}

        {devInbox?.token && (
          <div
            id="devEmailInboxPreview"
            style={{
              background: 'rgba(16, 185, 129, 0.08)',
              border: '1px solid rgba(52, 211, 153, 0.35)',
              borderRadius: 10,
              padding: '14px 16px',
              marginBottom: 18,
            }}
          >
            <div
              style={{
                fontSize: '0.72rem',
                fontWeight: 700,
                letterSpacing: '0.06em',
                color: '#34d399',
                marginBottom: 6,
              }}
            >
              SIMULATED EMAIL INBOX (DEVELOPMENT)
            </div>
            <div
              style={{
                fontSize: '0.84rem',
                color: 'var(--text-secondary)',
                lineHeight: 1.5,
                marginBottom: 12,
              }}
            >
              <div>
                <strong style={{ color: 'var(--text-primary)' }}>To:</strong> {devInbox.recipient}
              </div>
              <div>
                <strong style={{ color: 'var(--text-primary)' }}>Subject:</strong> {devInbox.subject}
              </div>
              <div style={{ marginTop: 6 }}>
                Use the button below within 15 minutes to set a new password:
              </div>
            </div>
            <Link
              to={`/reset-password?email=${encodeURIComponent(devInbox.recipient)}&token=${encodeURIComponent(devInbox.token)}`}
              id="btnSimulatedEmailReset"
              className="btn-save-profile auth-submit-btn"
              style={{ textDecoration: 'none' }}
            >
              <span>Open Password Reset Link</span>
              <span>→</span>
            </Link>
          </div>
        )}

        <form onSubmit={handleSubmit} className="auth-form" noValidate>
          <div className="form-group">
            <label htmlFor="forgotEmail" className="form-label">
              EMAIL ADDRESS
            </label>
            <div className="input-with-icon">
              <span className="input-icon">✉️</span>
              <input
                id="forgotEmail"
                type="email"
                className="form-control-dark"
                placeholder="e.g. student@school.edu"
                autoComplete="email"
                autoFocus
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>
          </div>

          <button
            type="submit"
            id="btnForgotSubmit"
            className="btn-save-profile auth-submit-btn"
            disabled={submitting}
          >
            <span>{submitting ? 'Sending...' : 'Send reset instructions'}</span>
            <span>→</span>
          </button>
        </form>

        <div className="auth-card-footer">
          <span>Remembered your password?</span>
          <Link to="/login" className="auth-switch-link">
            Back to Sign In
          </Link>
        </div>
      </div>
    </AuthLayout>
  );
};
