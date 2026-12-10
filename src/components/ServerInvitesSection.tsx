import React, { useCallback, useEffect, useState } from 'react';
import { ApiError, apiRequest, formatUtcDate } from '../services/apiClient';
import type { ServerInviteItem } from '../types/api';

interface ServerInvitesSectionProps {
  serverId: number;
  serverName: string;
}

export const ServerInvitesSection: React.FC<ServerInvitesSectionProps> = ({
  serverId,
  serverName,
}) => {
  const [invites, setInvites] = useState<ServerInviteItem[]>([]);
  const [expiresInHours, setExpiresInHours] = useState<string>('168');
  const [maxUses, setMaxUses] = useState<string>('');
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [copiedId, setCopiedId] = useState<number | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const loadInvites = useCallback(async () => {
    setLoading(true);
    setErrorMessage(null);
    try {
      const list = await apiRequest<ServerInviteItem[]>(`/api/invites/server/${serverId}`);
      setInvites(list ?? []);
    } catch (err) {
      setErrorMessage(
        err instanceof ApiError ? err.message : 'Unable to load invite links for this study room.',
      );
    } finally {
      setLoading(false);
    }
  }, [serverId]);

  useEffect(() => {
    void loadInvites();
  }, [loadInvites]);

  const getShareUrl = (code: string) => `${window.location.origin}/invite/${code}`;

  const handleCopy = async (invite: ServerInviteItem) => {
    const shareUrl = getShareUrl(invite.code);
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopiedId(invite.id);
      setFeedback(`Invite link copied to clipboard: ${shareUrl}`);
      setTimeout(() => {
        setCopiedId((prev) => (prev === invite.id ? null : prev));
      }, 2500);
    } catch {
      setFeedback(`Copy this link manually: ${shareUrl}`);
    }
  };

  const handleGenerateInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    setGenerating(true);
    setErrorMessage(null);
    setFeedback(null);

    try {
      const created = await apiRequest<ServerInviteItem>(`/api/invites/server/${serverId}`, {
        method: 'POST',
        body: JSON.stringify({
          expiresInHours: Number(expiresInHours),
          maxUses: maxUses ? Number(maxUses) : null,
        }),
      });
      setInvites((prev) => [created, ...prev]);
      setFeedback(`Invite link created for ${serverName}!`);
    } catch (err) {
      setErrorMessage(err instanceof ApiError ? err.message : 'Could not create invite link.');
    } finally {
      setGenerating(false);
    }
  };

  const handleRevoke = async (inviteId: number) => {
    setErrorMessage(null);
    setFeedback(null);
    try {
      await apiRequest(`/api/invites/${inviteId}`, { method: 'DELETE' });
      setInvites((prev) =>
        prev.map((inv) =>
          inv.id === inviteId ? { ...inv, isRevoked: true, isValid: false, statusLabel: 'Revoked' } : inv,
        ),
      );
      setFeedback('Invite link has been revoked.');
    } catch (err) {
      setErrorMessage(err instanceof ApiError ? err.message : 'Could not revoke invite link.');
    }
  };

  return (
    <div className="settings-card" style={{ marginTop: 20 }}>
      <div className="settings-card-header">
        <div
          className="header-icon-wrap"
          style={{ backgroundColor: 'rgba(16, 185, 129, 0.15)', color: '#34d399' }}
        >
          🔗
        </div>
        <div>
          <h3 className="settings-card-title">Invite Links — {serverName}</h3>
          <p className="settings-card-desc">
            Create shareable invite links so classmates can join this study room.
          </p>
        </div>
      </div>

      <div className="settings-card-body">
        {feedback && (
          <div className="profile-alert profile-alert-success" id="inviteFeedbackAlert">
            <span className="alert-icon">✓</span>
            <span>{feedback}</span>
          </div>
        )}

        {errorMessage && (
          <div className="profile-alert profile-alert-error" id="inviteErrorAlert">
            <span className="alert-icon">⚠️</span>
            <span>{errorMessage}</span>
          </div>
        )}

        <form
          onSubmit={handleGenerateInvite}
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            gap: 12,
            alignItems: 'flex-end',
            marginBottom: 18,
          }}
        >
          <div style={{ flex: '1 1 180px' }}>
            <label htmlFor="inviteExpirySelect" className="form-label">
              EXPIRATION
            </label>
            <select
              id="inviteExpirySelect"
              className="form-control-dark"
              value={expiresInHours}
              onChange={(e) => setExpiresInHours(e.target.value)}
            >
              <option value="1">1 hour</option>
              <option value="24">24 hours</option>
              <option value="168">7 days</option>
              <option value="720">30 days</option>
              <option value="0">Never expires</option>
            </select>
          </div>

          <div style={{ flex: '1 1 160px' }}>
            <label htmlFor="inviteMaxUsesSelect" className="form-label">
              MAX USES
            </label>
            <select
              id="inviteMaxUsesSelect"
              className="form-control-dark"
              value={maxUses}
              onChange={(e) => setMaxUses(e.target.value)}
            >
              <option value="">Unlimited</option>
              <option value="1">1 use</option>
              <option value="5">5 uses</option>
              <option value="10">10 uses</option>
              <option value="25">25 uses</option>
            </select>
          </div>

          <button
            type="submit"
            id="btnGenerateInvite"
            className="btn-save-profile"
            style={{ whiteSpace: 'nowrap' }}
            disabled={generating}
          >
            <span>🔗</span>
            <span>{generating ? 'Generating...' : 'Generate Invite Link'}</span>
          </button>
        </form>

        {loading ? (
          <p style={{ color: 'var(--text-muted)', fontSize: '0.88rem' }}>Loading invite links...</p>
        ) : invites.length === 0 ? (
          <div className="friends-empty-box" style={{ padding: 20 }}>
            <div style={{ fontWeight: 600, color: 'var(--text-primary)', marginBottom: 4 }}>
              No invite links created yet
            </div>
            <div style={{ fontSize: '0.84rem', color: 'var(--text-muted)' }}>
              Generate an invite link above to share with your classmates.
            </div>
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {invites.map((invite) => {
              const shareUrl = getShareUrl(invite.code);
              return (
                <div
                  key={invite.id}
                  style={{
                    backgroundColor: 'var(--bg-input)',
                    border: '1px solid var(--border-color)',
                    borderRadius: 10,
                    padding: '12px 14px',
                    display: 'flex',
                    flexWrap: 'wrap',
                    gap: 12,
                    alignItems: 'center',
                    justifyContent: 'space-between',
                  }}
                >
                  <div style={{ flex: '1 1 260px', minWidth: 0 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
                      <code
                        style={{
                          color: invite.isValid ? '#34d399' : '#9ca3af',
                          fontSize: '0.88rem',
                          wordBreak: 'break-all',
                        }}
                      >
                        {shareUrl}
                      </code>
                      <span
                        className="friends-badge"
                        style={{
                          backgroundColor: invite.isValid
                            ? 'rgba(34, 197, 94, 0.16)'
                            : 'rgba(239, 68, 68, 0.16)',
                          color: invite.isValid ? '#4ade80' : '#f87171',
                        }}
                      >
                        {invite.statusLabel}
                      </span>
                    </div>
                    <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                      Code: <strong>{invite.code}</strong> &bull; Uses: {invite.usesCount} /{' '}
                      {invite.maxUses ?? '∞'} &bull; Expires:{' '}
                      {invite.expiresAtUtc ? formatUtcDate(invite.expiresAtUtc, true) : 'Never'} &bull; By{' '}
                      {invite.createdByUsername}
                    </div>
                  </div>

                  <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                    <button
                      type="button"
                      className="btn-action-pill btn-action-add"
                      onClick={() => void handleCopy(invite)}
                      disabled={!invite.isValid}
                    >
                      {copiedId === invite.id ? '✓ Copied!' : '📋 Copy Link'}
                    </button>
                    {invite.isValid && (
                      <button
                        type="button"
                        className="admin-action-btn admin-btn-danger"
                        onClick={() => void handleRevoke(invite.id)}
                      >
                        Revoke
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
