import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ApiError, apiRequest } from '../services/apiClient';

function extractInviteCode(rawInput: string): string {
  const trimmed = rawInput.trim();
  const match = trimmed.match(/\/invite\/([^/?#\s]+)/i);
  if (match?.[1]) return match[1];
  return trimmed;
}

export const CreateServerPage: React.FC = () => {
  const navigate = useNavigate();
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const [inviteInput, setInviteInput] = useState('');
  const [inviteError, setInviteError] = useState<string | null>(null);

  useEffect(() => {
    document.title = 'Create a study room - StudyCord';
  }, []);

  const handleJoinViaInvite = (e: React.FormEvent) => {
    e.preventDefault();
    setInviteError(null);
    const code = extractInviteCode(inviteInput);
    if (!code) {
      setInviteError('Please enter an invite link or code.');
      return;
    }
    navigate(`/invite/${encodeURIComponent(code)}`);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    const trimmedName = name.trim();
    if (!trimmedName) {
      setErrorMessage('Study room name is required.');
      return;
    }
    if (trimmedName.length < 3 || trimmedName.length > 100) {
      setErrorMessage('Study room name must be between 3 and 100 characters.');
      return;
    }
    if (!/^[a-zA-Z0-9\s\-_]+$/.test(trimmedName)) {
      setErrorMessage(
        'Study room name can only contain letters, numbers, spaces, hyphens, and underscores.',
      );
      return;
    }
    if (description.length > 255) {
      setErrorMessage('Description cannot exceed 255 characters.');
      return;
    }

    setSubmitting(true);
    try {
      await apiRequest('/api/servers', {
        method: 'POST',
        body: JSON.stringify({
          Name: trimmedName,
          Description: description.trim() || null,
        }),
      });
      window.dispatchEvent(new Event('studycord:refresh-servers'));
      navigate(`/?serverName=${encodeURIComponent(trimmedName)}`);
    } catch (err) {
      setErrorMessage(
        err instanceof ApiError
          ? err.message
          : 'Could not create the study room because the backend is currently unavailable.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="modal-overlay create-server-page"
      style={{
        position: 'static',
        minHeight: '70vh',
        background: 'transparent',
        flexDirection: 'column',
        gap: 20,
        padding: '24px 16px',
      }}
    >
      <div className="studycord-modal-card">
        <div className="studycord-modal-header">
          <div className="studycord-modal-icon">🏛️</div>
          <h1 className="studycord-modal-title">Create a study room</h1>
          <p className="studycord-modal-subtitle">
            Set up a shared space where you and your classmates can organize channels and focus together.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="studycord-modal-form" noValidate>
          <div className="studycord-modal-body">
            {errorMessage && (
              <div className="validation-summary-errors" role="alert">
                {errorMessage}
              </div>
            )}

            <div className="studycord-form-group">
              <label htmlFor="serverNameInput" className="studycord-label">
                STUDY ROOM NAME *
              </label>
              <input
                id="serverNameInput"
                type="text"
                className="studycord-input"
                placeholder="e.g. Calculus Exam Prep"
                autoComplete="off"
                autoFocus
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </div>

            <div className="studycord-form-group">
              <label htmlFor="serverDescInput" className="studycord-label">
                DESCRIPTION (OPTIONAL)
              </label>
              <textarea
                id="serverDescInput"
                className="studycord-input"
                rows={3}
                placeholder="Short description or course subject"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />
            </div>
          </div>

          <div className="studycord-modal-footer">
            <Link to="/" className="studycord-btn-secondary">
              Cancel
            </Link>
            <button
              type="submit"
              className="studycord-btn-primary"
              style={{ whiteSpace: 'nowrap' }}
              disabled={submitting}
            >
              {submitting ? 'Creating...' : 'Create Study Room'}
            </button>
          </div>
        </form>
      </div>

      {/* Join Existing Room via Invite Card */}
      <div className="studycord-modal-card">
        <div className="studycord-modal-header" style={{ padding: '22px 26px 14px 26px' }}>
          <h2 className="studycord-modal-title" style={{ fontSize: '1.15rem' }}>
            Already have an invite?
          </h2>
          <p className="studycord-modal-subtitle">
            Paste an invite link or code below to join an existing study room.
          </p>
        </div>

        <form onSubmit={handleJoinViaInvite} className="studycord-modal-form" noValidate>
          <div className="studycord-modal-body" style={{ paddingTop: 14 }}>
            {inviteError && (
              <div className="validation-summary-errors" role="alert">
                {inviteError}
              </div>
            )}
            <div className="studycord-form-group" style={{ marginBottom: 0 }}>
              <label htmlFor="joinInviteCodeInput" className="studycord-label">
                INVITE LINK OR CODE
              </label>
              <input
                id="joinInviteCodeInput"
                type="text"
                className="studycord-input"
                placeholder="e.g. http://localhost:5173/invite/AbC123 or AbC123"
                autoComplete="off"
                value={inviteInput}
                onChange={(e) => setInviteInput(e.target.value)}
              />
            </div>
          </div>

          <div className="studycord-modal-footer" style={{ justifyContent: 'flex-end' }}>
            <button
              type="submit"
              id="btnJoinViaInviteCard"
              className="studycord-btn-primary"
              style={{ whiteSpace: 'nowrap' }}
            >
              Join Study Room
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
