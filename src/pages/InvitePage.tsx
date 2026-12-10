import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { AuthLayout } from '../components/AuthLayout';
import { useAuth } from '../context/AuthContext';
import { ApiError, apiRequest } from '../services/apiClient';
import type { InvitePreviewDto, JoinServerResponse } from '../types/api';

export const InvitePage: React.FC = () => {
  const { code } = useParams<{ code: string }>();
  const { isAuthenticated } = useAuth();
  const navigate = useNavigate();

  const [preview, setPreview] = useState<InvitePreviewDto | null>(null);
  const [loading, setLoading] = useState(true);
  const [joining, setJoining] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    document.title = 'Server Invite - StudyCord';
  }, []);

  useEffect(() => {
    if (!code) {
      setErrorMessage('Invalid invite link.');
      setLoading(false);
      return;
    }

    let cancelled = false;
    setLoading(true);
    setErrorMessage(null);

    apiRequest<InvitePreviewDto>(`/api/invites/code/${encodeURIComponent(code)}`)
      .then((data) => {
        if (!cancelled) {
          setPreview(data);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setErrorMessage(
            err instanceof ApiError ? err.message : 'This invite link is invalid or has expired.',
          );
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [code, isAuthenticated]);

  const handleJoin = async () => {
    if (!code) return;
    setJoining(true);
    setErrorMessage(null);

    try {
      const res = await apiRequest<JoinServerResponse>(
        `/api/invites/code/${encodeURIComponent(code)}/join`,
        { method: 'POST' },
      );
      window.dispatchEvent(new Event('studycord:refresh-servers'));
      navigate(`/?serverName=${encodeURIComponent(res.serverName)}`, { replace: true });
    } catch (err) {
      setErrorMessage(
        err instanceof ApiError ? err.message : 'Could not join this study room.',
      );
    } finally {
      setJoining(false);
    }
  };

  const returnUrlParam = encodeURIComponent(`/invite/${code ?? ''}`);

  return (
    <AuthLayout>
      <div className="auth-card" style={{ textAlign: 'center' }}>
        {loading ? (
          <div className="auth-card-header">
            <div className="auth-badge">SERVER INVITE</div>
            <h1 className="auth-title">Checking invite link...</h1>
            <p className="auth-subtitle">Please wait while we validate your invite.</p>
          </div>
        ) : !preview || !preview.isValid || errorMessage ? (
          <>
            <div className="auth-card-header">
              <div
                className="auth-badge"
                style={{
                  background: 'rgba(239,68,68,0.16)',
                  color: '#f87171',
                  borderColor: 'rgba(239,68,68,0.35)',
                }}
              >
                INVITE INVALID
              </div>
              <div style={{ fontSize: '2.4rem', margin: '10px 0' }}>🚫</div>
              <h1 className="auth-title">Invite Unavailable</h1>
              <p className="auth-subtitle" id="inviteErrorReason">
                {errorMessage ||
                  preview?.invalidReason ||
                  'This invite link is invalid, revoked, or has expired.'}
              </p>
            </div>

            <Link
              to={isAuthenticated ? '/' : '/login'}
              className="btn-save-profile auth-submit-btn"
              style={{ textDecoration: 'none' }}
            >
              <span>← Back to StudyCord</span>
            </Link>
          </>
        ) : (
          <>
            <div className="auth-card-header">
              <div className="auth-badge">YOU HAVE BEEN INVITED</div>
              <div
                style={{
                  width: 64,
                  height: 64,
                  margin: '12px auto',
                  borderRadius: 16,
                  background: 'var(--primary-green)',
                  color: '#111816',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: '1.5rem',
                  fontWeight: 700,
                }}
              >
                {preview.serverName
                  .split(/\s+/)
                  .filter(Boolean)
                  .slice(0, 2)
                  .map((w) => w.charAt(0).toUpperCase())
                  .join('') || 'SC'}
              </div>
              <h1 className="auth-title" id="inviteServerName">
                {preview.serverName}
              </h1>
              <p className="auth-subtitle">
                {preview.serverDescription || 'Study room on StudyCord'}
              </p>
              <div
                style={{
                  display: 'inline-block',
                  padding: '4px 12px',
                  borderRadius: 999,
                  backgroundColor: 'rgba(52, 211, 153, 0.14)',
                  color: '#34d399',
                  fontSize: '0.82rem',
                  fontWeight: 600,
                }}
              >
                👥 {preview.membersCount}{' '}
                {preview.membersCount === 1 ? 'member' : 'members'}
              </div>
            </div>

            {isAuthenticated ? (
              preview.isAlreadyMember ? (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                  <div className="profile-alert profile-alert-success" style={{ textAlign: 'left' }}>
                    <span>✓</span>
                    <span>You are already a member of this study room.</span>
                  </div>
                  <Link
                    to={`/?serverName=${encodeURIComponent(preview.serverName)}`}
                    id="btnOpenJoinedServer"
                    className="btn-save-profile auth-submit-btn"
                    style={{ textDecoration: 'none' }}
                  >
                    <span>Open Study Room</span>
                    <span>→</span>
                  </Link>
                </div>
              ) : (
                <button
                  type="button"
                  id="btnAcceptInvite"
                  className="btn-save-profile auth-submit-btn"
                  disabled={joining}
                  onClick={handleJoin}
                >
                  <span>{joining ? 'Joining...' : `Accept Invite & Join ${preview.serverName}`}</span>
                  <span>→</span>
                </button>
              )
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                <p style={{ fontSize: '0.86rem', color: 'var(--text-secondary)', marginBottom: 4 }}>
                  Sign in or register to join this study room.
                </p>
                <Link
                  to={`/login?returnUrl=${returnUrlParam}`}
                  id="btnInviteLogin"
                  className="btn-save-profile auth-submit-btn"
                  style={{ textDecoration: 'none' }}
                >
                  <span>Sign in to Join</span>
                  <span>→</span>
                </Link>
                <Link
                  to={`/register?returnUrl=${returnUrlParam}`}
                  id="btnInviteRegister"
                  className="auth-switch-link"
                  style={{ fontSize: '0.9rem' }}
                >
                  Create a new account to join
                </Link>
              </div>
            )}
          </>
        )}
      </div>
    </AuthLayout>
  );
};
