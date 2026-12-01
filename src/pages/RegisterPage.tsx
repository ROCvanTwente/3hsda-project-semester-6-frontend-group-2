import React, { useEffect, useState } from 'react';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { AuthLayout } from '../components/AuthLayout';
import { PasswordStrengthField } from '../components/PasswordStrengthField';
import { useAuth } from '../context/AuthContext';
import { ApiError } from '../services/apiClient';

export const RegisterPage: React.FC = () => {
  const { isAuthenticated, register } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [studySubject, setStudySubject] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showConfirm, setShowConfirm] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const rawReturnUrl = searchParams.get('returnUrl') ?? '';
  const safeReturnUrl =
    rawReturnUrl.startsWith('/') && !rawReturnUrl.startsWith('//') ? rawReturnUrl : '/';

  useEffect(() => {
    document.title = 'Register - StudyCord';
  }, []);

  if (isAuthenticated) {
    return <Navigate to="/" replace />;
  }

  const passwordsMismatch = Boolean(confirmPassword) && password !== confirmPassword;
  const passwordsMatch = Boolean(confirmPassword) && password === confirmPassword;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    if (username.trim().length < 3 || username.trim().length > 50) {
      setErrorMessage('Username must be between 3 and 50 characters.');
      return;
    }
    if (!email.trim()) {
      setErrorMessage('Email address is required.');
      return;
    }
    if (!password || password.length < 8) {
      setErrorMessage('Password must be at least 8 characters long.');
      return;
    }
    if (password !== confirmPassword) {
      setErrorMessage('The passwords do not match.');
      return;
    }

    setSubmitting(true);
    try {
      await register({
        username,
        email,
        studySubject,
        password,
        confirmPassword,
      });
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
      <div className="auth-card auth-card-wide">
        <div className="auth-card-header">
          <div className="auth-badge">NEW ACCOUNT</div>
          <h1 className="auth-title">Register for StudyCord</h1>
          <p className="auth-subtitle">
            Create a secure student account to use study rooms, chats, and friends.
          </p>
        </div>

        {errorMessage && (
          <div className="profile-alert profile-alert-error auth-alert" id="registerErrorAlert" role="alert">
            <span>⚠️</span>
            <span>{errorMessage}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="auth-form" noValidate>
          <div className="form-group">
            <label htmlFor="registerUsername" className="form-label">
              USERNAME (3 TO 50 CHARACTERS) *
            </label>
            <div className="input-with-icon">
              <span className="input-icon">👤</span>
              <input
                id="registerUsername"
                type="text"
                className="form-control-dark"
                placeholder="Choose a username"
                autoComplete="username"
                autoFocus
                value={username}
                onChange={(e) => setUsername(e.target.value)}
              />
            </div>
          </div>

          <div className="form-group">
            <label htmlFor="registerEmail" className="form-label">
              EMAIL ADDRESS *
            </label>
            <div className="input-with-icon">
              <span className="input-icon">✉️</span>
              <input
                id="registerEmail"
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
            <label htmlFor="registerSubject" className="form-label">
              STUDY SUBJECT / MAJOR (OPTIONAL)
            </label>
            <div className="input-with-icon">
              <span className="input-icon">🎓</span>
              <input
                id="registerSubject"
                type="text"
                className="form-control-dark"
                placeholder="e.g. Computer Science"
                value={studySubject}
                onChange={(e) => setStudySubject(e.target.value)}
              />
            </div>
          </div>

          <PasswordStrengthField
            id="registerPassword"
            label="PASSWORD *"
            value={password}
            onChange={setPassword}
          />

          <div className="form-group">
            <label htmlFor="registerConfirmPassword" className="form-label">
              CONFIRM PASSWORD *
            </label>
            <div className="input-with-icon input-with-toggle">
              <span className="input-icon">🛡️</span>
              <input
                id="registerConfirmPassword"
                type={showConfirm ? 'text' : 'password'}
                className="form-control-dark"
                placeholder="Repeat your password"
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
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
            {confirmPassword && (
              <span
                id="matchHint"
                className="form-hint"
                style={{ color: passwordsMatch ? '#34d399' : '#f87171' }}
              >
                {passwordsMatch ? '✓ Passwords match' : passwordsMismatch ? 'Passwords do not match yet' : ''}
              </span>
            )}
          </div>

          <button
            type="submit"
            id="btnRegisterSubmit"
            className="btn-save-profile auth-submit-btn"
            disabled={submitting}
          >
            <span>{submitting ? 'Creating account...' : 'Create secure account'}</span>
            <span>✓</span>
          </button>
        </form>

        <div className="auth-card-footer">
          <span>Already have an account?</span>
          <Link
            to={rawReturnUrl ? `/login?returnUrl=${encodeURIComponent(rawReturnUrl)}` : '/login'}
            className="auth-switch-link"
          >
            Sign in here
          </Link>
        </div>
      </div>
    </AuthLayout>
  );
};
