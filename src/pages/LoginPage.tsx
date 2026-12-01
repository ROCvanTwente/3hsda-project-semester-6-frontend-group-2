import React, { useEffect, useState } from 'react';
import { Link, Navigate, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { AuthLayout } from '../components/AuthLayout';
import { useAuth } from '../context/AuthContext';
import { ApiError } from '../services/apiClient';

export const LoginPage: React.FC = () => {
  const { isAuthenticated, login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();

  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const authNotice = (location.state as { authNotice?: string } | null)?.authNotice ?? null;
  const rawReturnUrl = searchParams.get('returnUrl') ?? '';
  const safeReturnUrl =
    rawReturnUrl.startsWith('/') && !rawReturnUrl.startsWith('//') ? rawReturnUrl : '/';

  useEffect(() => {
    document.title = 'Sign In - StudyCord';
  }, []);

  if (isAuthenticated) {
    return <Navigate to="/" replace />;
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    if (!identifier.trim()) {
      setErrorMessage('Please enter your username or email address.');
      return;
    }
    if (!password) {
      setErrorMessage('Please enter your password.');
      return;
    }

    setSubmitting(true);
    try {
      await login(identifier, password, rememberMe);
      navigate(safeReturnUrl, { replace: true });
    } catch (err) {
      if (err instanceof ApiError) {
        setErrorMessage(err.message);
      } else {
        setErrorMessage('The StudyCord server is temporarily unavailable. Please try again later.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthLayout>
      <div className="auth-card">
        <div className="auth-card-header">
          <div className="auth-badge">WELCOME BACK</div>
          <h1 className="auth-title">Sign in to StudyCord</h1>
          <p className="auth-subtitle">
            Sign in to continue to your study rooms, friends, and chats.
          </p>
        </div>

        {authNotice && (
          <div className="profile-alert profile-alert-success auth-alert">
            <span>✓</span>
            <span>{authNotice}</span>
          </div>
        )}

        {errorMessage && (
          <div className="profile-alert profile-alert-error auth-alert" id="loginErrorAlert" role="alert">
            <span>⚠️</span>
            <span>{errorMessage}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="auth-form" noValidate>
          <div className="form-group">
            <label htmlFor="loginIdentifier" className="form-label">
              USERNAME OR EMAIL
            </label>
            <div className="input-with-icon">
              <span className="input-icon">👤</span>
              <input
                id="loginIdentifier"
                type="text"
                className="form-control-dark"
                placeholder="e.g. student@school.edu"
                autoComplete="username"
                autoFocus
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
              />
            </div>
          </div>

          <div className="form-group">
            <label htmlFor="loginPassword" className="form-label">
              PASSWORD
            </label>
            <div className="input-with-icon input-with-toggle">
              <span className="input-icon">🔒</span>
              <input
                id="loginPassword"
                type={showPassword ? 'text' : 'password'}
                className="form-control-dark"
                placeholder="Enter your password"
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
              <button
                type="button"
                className="password-toggle-btn"
                onClick={() => setShowPassword((prev) => !prev)}
                title="Show/hide password"
                aria-label="Show or hide password"
              >
                {showPassword ? '🙈' : '👁️'}
              </button>
            </div>
          </div>

          <div className="auth-options-row">
            <label className="auth-checkbox-label">
              <input
                type="checkbox"
                className="auth-checkbox"
                checked={rememberMe}
                onChange={(e) => setRememberMe(e.target.checked)}
              />
              <span>Stay signed in (7 days)</span>
            </label>
            <Link
              to="/forgot-password"
              id="linkForgotPassword"
              className="auth-switch-link"
              style={{ fontSize: '0.84rem' }}
            >
              Forgot password?
            </Link>
          </div>

          <button
            type="submit"
            id="btnLoginSubmit"
            className="btn-save-profile auth-submit-btn"
            disabled={submitting}
          >
            <span>{submitting ? 'Signing In...' : 'Sign In'}</span>
            <span>→</span>
          </button>
        </form>

        <div className="auth-card-footer">
          <span>Don&apos;t have a StudyCord account yet?</span>
          <Link
            to={rawReturnUrl ? `/register?returnUrl=${encodeURIComponent(rawReturnUrl)}` : '/register'}
            className="auth-switch-link"
          >
            Register now
          </Link>
        </div>
      </div>
    </AuthLayout>
  );
};
