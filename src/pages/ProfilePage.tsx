import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import {
  ApiError,
  apiRequest,
  formatUtcDate,
  getStatusColor,
  getStatusLabel,
  resolveMediaUrl,
} from '../services/apiClient';
import type { UserProfile } from '../types/api';

const STATUS_OPTIONS = [
  {
    value: 'Online',
    color: '#22c55e',
    title: 'Online',
    desc: 'You are active and visible to all classmates.',
  },
  {
    value: 'Away',
    color: '#f59e0b',
    title: 'Away',
    desc: 'Temporarily stepped away from your keyboard.',
  },
  {
    value: 'Do Not Disturb',
    color: '#ef4444',
    title: 'Do Not Disturb',
    desc: 'Suppress notifications while studying in deep focus.',
  },
  {
    value: 'Invisible',
    color: '#6b7280',
    title: 'Invisible',
    desc: 'You appear offline to everyone while keeping full access.',
  },
];

export const ProfilePage: React.FC = () => {
  const { logout, refreshProfile, applyProfileUpdate } = useAuth();
  const navigate = useNavigate();

  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [username, setUsername] = useState('');
  const [availabilityStatus, setAvailabilityStatus] = useState('Online');
  const [customStatus, setCustomStatus] = useState('');
  const [studySubject, setStudySubject] = useState('');
  const [bio, setBio] = useState('');

  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [localAvatarPreview, setLocalAvatarPreview] = useState<string | null>(null);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');

  const [deleteCurrentPassword, setDeleteCurrentPassword] = useState('');
  const [deleteConfirmationText, setDeleteConfirmationText] = useState('');

  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    document.title = 'My Profile & Status - StudyCord';
  }, []);

  useEffect(() => {
    let cancelled = false;
    apiRequest<UserProfile>('/api/profile')
      .then((data) => {
        if (cancelled) return;
        setProfile(data);
        setUsername(data.username ?? '');
        setAvailabilityStatus(data.availabilityStatus || 'Online');
        setCustomStatus(data.customStatus ?? '');
        setStudySubject(data.studySubject ?? '');
        setBio(data.bio ?? '');
      })
      .catch((err) => {
        if (!cancelled) {
          setErrorMessage(err instanceof ApiError ? err.message : 'Unable to load profile.');
        }
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSuccessMessage(null);
    setErrorMessage(null);

    const trimmedUsername = username.trim();
    if (trimmedUsername.length < 3 || trimmedUsername.length > 50) {
      setErrorMessage('Username must be between 3 and 50 characters.');
      return;
    }

    try {
      const updated = await apiRequest<UserProfile>('/api/profile', {
        method: 'PUT',
        body: JSON.stringify({
          username: trimmedUsername,
          availabilityStatus,
          customStatus,
          studySubject,
          bio,
        }),
      });
      setProfile(updated);
      applyProfileUpdate(updated);
      setSuccessMessage('Your profile details and availability status have been saved!');
    } catch (err) {
      setErrorMessage(err instanceof ApiError ? err.message : 'Failed to save profile.');
    }
  };

  const handleAvatarSelection = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0] ?? null;
    setSelectedFile(file);
    if (!file) {
      setLocalAvatarPreview(null);
      return;
    }
    const reader = new FileReader();
    reader.onload = (evt) => {
      setLocalAvatarPreview(typeof evt.target?.result === 'string' ? evt.target.result : null);
    };
    reader.readAsDataURL(file);
  };

  const handleUploadAvatar = async (e: React.FormEvent) => {
    e.preventDefault();
    setSuccessMessage(null);
    setErrorMessage(null);

    if (!selectedFile) {
      setErrorMessage('Please select a photo to upload first.');
      return;
    }

    try {
      const formData = new FormData();
      formData.append('avatarFile', selectedFile);
      await apiRequest('/api/profile/avatar', {
        method: 'POST',
        body: formData,
      });
      const updated = await refreshProfile();
      if (updated) setProfile(updated);
      setSelectedFile(null);
      setLocalAvatarPreview(null);
      setSuccessMessage('Your new profile picture has been uploaded!');
    } catch (err) {
      setErrorMessage(err instanceof ApiError ? err.message : 'Failed to upload profile picture.');
    }
  };

  const handleRemoveAvatar = async () => {
    if (!window.confirm('Are you sure you want to remove your profile picture and reset to default?')) {
      return;
    }
    setSuccessMessage(null);
    setErrorMessage(null);

    try {
      await apiRequest('/api/profile/avatar', { method: 'DELETE' });
      const updated = await refreshProfile();
      if (updated) setProfile(updated);
      setLocalAvatarPreview(null);
      setSuccessMessage('Your profile picture has been removed.');
    } catch (err) {
      setErrorMessage(err instanceof ApiError ? err.message : 'Failed to remove profile picture.');
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setSuccessMessage(null);
    setErrorMessage(null);

    if (!currentPassword || !newPassword) {
      setErrorMessage('Please enter both your current and new password.');
      return;
    }
    if (newPassword !== confirmNewPassword) {
      setErrorMessage('The new passwords do not match.');
      return;
    }

    try {
      await apiRequest('/api/auth/change-password', {
        method: 'POST',
        body: JSON.stringify({ currentPassword, newPassword, confirmNewPassword }),
      });
      setCurrentPassword('');
      setNewPassword('');
      setConfirmNewPassword('');
      setSuccessMessage('Your password has been updated successfully!');
    } catch (err) {
      setErrorMessage(err instanceof ApiError ? err.message : 'Failed to update password.');
    }
  };

  const handleDeleteAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    setSuccessMessage(null);
    setErrorMessage(null);

    if (!deleteCurrentPassword.trim()) {
      setErrorMessage('Please enter your current password to confirm your identity.');
      return;
    }
    const trimmedConfirm = deleteConfirmationText.trim();
    if (trimmedConfirm.toUpperCase() !== 'DELETE') {
      setErrorMessage('Please type DELETE to confirm permanent account deletion.');
      return;
    }
    if (!window.confirm('Permanently delete your StudyCord account? This action cannot be undone.')) {
      return;
    }

    try {
      await apiRequest('/api/auth/delete-account', {
        method: 'POST',
        body: JSON.stringify({
          currentPassword: deleteCurrentPassword,
          confirmationText: trimmedConfirm,
        }),
      });
      logout();
      navigate('/login', {
        replace: true,
        state: { authNotice: 'Your StudyCord account has been permanently deleted.' },
      });
    } catch (err) {
      setErrorMessage(err instanceof ApiError ? err.message : 'Unable to delete your account.');
    }
  };

  const statusColor = getStatusColor(availabilityStatus);
  const statusLabel = getStatusLabel(availabilityStatus);
  const displayName = username.trim() || profile?.username || 'Student';
  const avatarDisplayUrl = localAvatarPreview || resolveMediaUrl(profile?.avatarUrl);

  return (
    <div className="profile-page-container">
      <div className="profile-subbar">
        <div className="profile-subbar-title">
          <span className="subbar-icon">👤</span>
          <div>
            <h1 className="subbar-heading">Manage Profile &amp; Status</h1>
            <p className="subbar-subheading">
              Customize your username, profile picture, custom status, and availability.
            </p>
          </div>
        </div>
        <div className="profile-subbar-actions">
          <Link to="/" className="btn-back-home">
            <span>←</span>
            <span>Back to Study Space</span>
          </Link>
        </div>
      </div>

      {successMessage && (
        <div className="profile-alert profile-alert-success" id="successBanner">
          <span className="alert-icon">✓</span>
          <div>
            <strong>Success!</strong> {successMessage}
          </div>
          <button type="button" className="alert-close" onClick={() => setSuccessMessage(null)}>
            ✕
          </button>
        </div>
      )}

      {errorMessage && (
        <div className="profile-alert profile-alert-error" id="errorBanner">
          <span className="alert-icon">⚠️</span>
          <div>
            <strong>Error:</strong> {errorMessage}
          </div>
          <button type="button" className="alert-close" onClick={() => setErrorMessage(null)}>
            ✕
          </button>
        </div>
      )}

      <div className="profile-grid">
        {/* LEFT COLUMN: LIVE PROFILE PREVIEW CARD */}
        <div className="profile-col-preview">
          <div className="profile-card-preview">
            <div className="card-banner">
              <span className="banner-badge">PROFILE PREVIEW</span>
            </div>

            <div className="avatar-container">
              <div className="avatar-large" id="avatarPreviewContainer">
                {avatarDisplayUrl ? (
                  <img src={avatarDisplayUrl} alt={displayName} className="avatar-img-round" />
                ) : (
                  <div className="avatar-fallback" id="liveAvatarFallback">
                    {displayName.charAt(0).toUpperCase()}
                  </div>
                )}
              </div>
              <span
                className="status-indicator-badge"
                id="previewStatusBadge"
                style={{ backgroundColor: statusColor }}
                title={`Status: ${availabilityStatus}`}
              />
            </div>

            <div className="preview-info">
              <h2 className="preview-username" id="previewUsername">
                {displayName}
              </h2>
              <span className="preview-handle" id="previewHandle">
                @{displayName.toLowerCase()}
              </span>

              <div className="preview-status-pill" id="previewStatusPill">
                <span
                  className="status-dot-small"
                  id="previewStatusDot"
                  style={{ backgroundColor: statusColor }}
                />
                <span id="previewStatusLabel">{statusLabel}</span>
              </div>

              <div className="preview-custom-status" id="previewCustomStatusBox">
                <span className="status-quote-icon">💬</span>
                <span id="previewCustomStatusText">
                  {customStatus.trim() || 'No custom status set'}
                </span>
              </div>

              <hr className="preview-divider" />

              <div className="preview-meta-section">
                <div className="meta-item">
                  <span className="meta-label">📚 STUDY SUBJECT / MAJOR:</span>
                  <span className="meta-value" id="previewStudySubject">
                    {studySubject.trim() || 'Not specified'}
                  </span>
                </div>

                <div className="meta-item">
                  <span className="meta-label">📝 ABOUT ME (BIO):</span>
                  <p className="meta-bio" id="previewBio">
                    {bio.trim() || 'No biography added yet.'}
                  </p>
                </div>

                <div className="meta-item">
                  <span className="meta-label">📅 MEMBER SINCE:</span>
                  <span className="meta-value-muted">
                    {profile?.createdAt ? formatUtcDate(profile.createdAt) : '—'}
                  </span>
                </div>
              </div>

              <div className="preview-visibility-notice" id="visibilityNotice">
                {availabilityStatus.toLowerCase() === 'invisible' ? (
                  <div className="notice-invisible">
                    <span className="notice-icon">👻</span>
                    <div>
                      <strong>Invisible mode active:</strong> You appear <em>Offline</em> to other
                      users, while keeping full access.
                    </div>
                  </div>
                ) : (
                  <div className="notice-visible">
                    <span className="notice-icon">👁️</span>
                    <div>
                      <strong>Visibility:</strong> You are visible as <em>{statusLabel}</em> to all
                      friends and study rooms.
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* RIGHT COLUMN: SETTINGS FORMS */}
        <div className="profile-col-forms">
          <form onSubmit={handleSaveProfile} id="profileForm" className="profile-settings-form">
            {/* SECTION 1 */}
            <div className="settings-card">
              <div className="settings-card-header">
                <div
                  className="header-icon-wrap"
                  style={{ backgroundColor: 'rgba(52, 211, 153, 0.15)', color: '#34d399' }}
                >
                  📶
                </div>
                <div>
                  <h3 className="settings-card-title">1. Availability Status &amp; Custom Status</h3>
                  <p className="settings-card-desc">
                    Choose how your availability appears to others and add a custom status message.
                  </p>
                </div>
              </div>

              <div className="settings-card-body">
                <label className="form-section-label">CHOOSE YOUR AVAILABILITY STATUS</label>
                <div className="status-options-grid">
                  {STATUS_OPTIONS.map((opt) => (
                    <label
                      key={opt.value}
                      className={`status-option-label ${
                        availabilityStatus.toLowerCase() === opt.value.toLowerCase() ? 'selected' : ''
                      }`}
                    >
                      <input
                        type="radio"
                        name="availabilityStatus"
                        value={opt.value}
                        checked={availabilityStatus.toLowerCase() === opt.value.toLowerCase()}
                        onChange={() => setAvailabilityStatus(opt.value)}
                        className="status-radio-input"
                      />
                      <div className="status-option-card">
                        <div className="status-option-top">
                          <span className="status-circle" style={{ backgroundColor: opt.color }} />
                          <span className="status-name">{opt.title}</span>
                        </div>
                        <span className="status-desc">{opt.desc}</span>
                      </div>
                    </label>
                  ))}
                </div>

                <div className="form-group" style={{ marginTop: 18 }}>
                  <label className="form-label" htmlFor="inputCustomStatus">
                    <span>CUSTOM STATUS (WHAT ARE YOU WORKING ON?)</span>
                    <span className="char-counter">{customStatus.length}/100</span>
                  </label>
                  <div className="input-with-icon">
                    <span className="input-icon">💭</span>
                    <input
                      type="text"
                      id="inputCustomStatus"
                      className="form-control-dark"
                      placeholder="e.g. Practicing Calculus exam exercises..."
                      maxLength={100}
                      value={customStatus}
                      onChange={(e) => setCustomStatus(e.target.value)}
                    />
                  </div>
                  <span className="form-hint">
                    Shown beneath your username in chats and the friends list.
                  </span>
                </div>
              </div>
            </div>

            {/* SECTION 2 */}
            <div className="settings-card" style={{ marginTop: 20 }}>
              <div className="settings-card-header">
                <div
                  className="header-icon-wrap"
                  style={{ backgroundColor: 'rgba(59, 130, 246, 0.15)', color: '#60a5fa' }}
                >
                  📝
                </div>
                <div>
                  <h3 className="settings-card-title">2. Account Details &amp; Study Information</h3>
                  <p className="settings-card-desc">
                    Update your unique username, study subject, and profile bio.
                  </p>
                </div>
              </div>

              <div className="settings-card-body">
                <div className="form-group">
                  <label className="form-label" htmlFor="inputUsername">
                    USERNAME (3 TO 50 CHARACTERS) *
                  </label>
                  <div className="input-with-icon">
                    <span className="input-icon">@</span>
                    <input
                      type="text"
                      id="inputUsername"
                      className="form-control-dark"
                      placeholder="Enter your username..."
                      required
                      minLength={3}
                      maxLength={50}
                      value={username}
                      onChange={(e) => setUsername(e.target.value)}
                    />
                  </div>
                  <span className="form-hint">
                    Your username must be unique and is used by friends to find you.
                  </span>
                </div>

                <div className="form-group">
                  <label className="form-label">EMAIL ADDRESS (LINKED TO ACCOUNT)</label>
                  <input
                    type="text"
                    value={profile?.email ?? ''}
                    className="form-control-dark"
                    disabled
                    style={{ opacity: 0.65, cursor: 'not-allowed' }}
                  />
                  <span className="form-hint">
                    Email addresses cannot be changed directly from your profile.
                  </span>
                </div>

                <div className="form-group">
                  <label className="form-label" htmlFor="inputStudySubject">
                    STUDY SUBJECT / ACTIVE COURSES
                  </label>
                  <div className="input-with-icon">
                    <span className="input-icon">🎓</span>
                    <input
                      type="text"
                      id="inputStudySubject"
                      className="form-control-dark"
                      placeholder="e.g. Computer Science & Math B..."
                      maxLength={100}
                      value={studySubject}
                      onChange={(e) => setStudySubject(e.target.value)}
                    />
                  </div>
                </div>

                <div className="form-group">
                  <label className="form-label" htmlFor="inputBio">
                    <span>ABOUT ME (BIO)</span>
                    <span className="char-counter">{bio.length}/500</span>
                  </label>
                  <textarea
                    id="inputBio"
                    className="form-control-dark form-textarea"
                    rows={3}
                    placeholder="Share something about yourself, your studies, and current focus..."
                    maxLength={500}
                    value={bio}
                    onChange={(e) => setBio(e.target.value)}
                  />
                </div>

                <div className="form-actions-bar">
                  <button type="submit" id="btnSaveProfile" className="btn-save-profile">
                    <span className="btn-icon">💾</span>
                    <span>Save Profile &amp; Status</span>
                  </button>
                </div>
              </div>
            </div>
          </form>

          {/* SECTION 3: UPLOAD PROFILE PICTURE */}
          <div className="settings-card" style={{ marginTop: 20 }}>
            <div className="settings-card-header">
              <div
                className="header-icon-wrap"
                style={{ backgroundColor: 'rgba(245, 158, 11, 0.15)', color: '#fbbf24' }}
              >
                🖼️
              </div>
              <div>
                <h3 className="settings-card-title">3. Upload &amp; Manage Profile Picture</h3>
                <p className="settings-card-desc">
                  Upload an image (.png, .jpg, .jpeg, .webp, .gif) up to 5 MB.
                </p>
              </div>
            </div>

            <div className="settings-card-body">
              <form onSubmit={handleUploadAvatar} className="avatar-upload-form">
                <div className="avatar-upload-row">
                  <div className="upload-dropzone" id="avatarDropzone">
                    <input
                      type="file"
                      id="avatarFileInput"
                      accept=".png,.jpg,.jpeg,.webp,.gif"
                      className="file-input-hidden"
                      onChange={handleAvatarSelection}
                    />
                    <label htmlFor="avatarFileInput" className="upload-dropzone-label">
                      <span className="upload-icon">📁</span>
                      <span className="upload-main-text" id="uploadFilenameText">
                        {selectedFile
                          ? `${selectedFile.name} (${Math.round(selectedFile.size / 1024)} KB)`
                          : 'Click to select a photo'}
                      </span>
                      <span className="upload-sub-text">PNG, JPG, JPEG, WEBP or GIF (max 5 MB)</span>
                    </label>
                  </div>

                  <div className="avatar-actions-btns">
                    <button type="submit" id="btnUploadAvatar" className="btn-upload-avatar">
                      <span>⬆️</span>
                      <span>Upload new photo</span>
                    </button>
                  </div>
                </div>
              </form>

              {profile?.avatarUrl && (
                <div className="remove-avatar-section">
                  <button
                    type="button"
                    id="btnRemoveAvatar"
                    className="btn-remove-avatar"
                    onClick={handleRemoveAvatar}
                  >
                    <span>🗑️</span>
                    <span>Remove profile picture (reset to default)</span>
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* SECTION 4: SECURITY, CHANGE PASSWORD & DELETE ACCOUNT */}
          <div className="settings-card" style={{ marginTop: 20 }}>
            <div className="settings-card-header">
              <div
                className="header-icon-wrap"
                style={{ backgroundColor: 'rgba(239, 68, 68, 0.14)', color: '#f87171' }}
              >
                🔐
              </div>
              <div>
                <h3 className="settings-card-title">4. Account Security &amp; Change Password</h3>
                <p className="settings-card-desc">
                  Use at least 8 characters with uppercase, lowercase, numbers, and a special character.
                </p>
              </div>
            </div>

            <div className="settings-card-body">
              <form onSubmit={handleChangePassword} className="profile-settings-form">
                <div className="form-group">
                  <label className="form-label" htmlFor="inputCurrentPassword">
                    CURRENT PASSWORD *
                  </label>
                  <input
                    type="password"
                    id="inputCurrentPassword"
                    className="form-control-dark"
                    required
                    autoComplete="current-password"
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                  />
                </div>

                <div className="form-group">
                  <label className="form-label" htmlFor="inputNewPassword">
                    NEW PASSWORD *
                  </label>
                  <input
                    type="password"
                    id="inputNewPassword"
                    className="form-control-dark"
                    required
                    minLength={8}
                    autoComplete="new-password"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                  />
                </div>

                <div className="form-group">
                  <label className="form-label" htmlFor="inputConfirmNewPassword">
                    CONFIRM NEW PASSWORD *
                  </label>
                  <input
                    type="password"
                    id="inputConfirmNewPassword"
                    className="form-control-dark"
                    required
                    minLength={8}
                    autoComplete="new-password"
                    value={confirmNewPassword}
                    onChange={(e) => setConfirmNewPassword(e.target.value)}
                  />
                </div>

                <div className="form-actions-bar" style={{ justifyContent: 'space-between', alignItems: 'center' }}>
                  <button type="submit" id="btnChangePassword" className="btn-upload-avatar">
                    <span>🔑</span>
                    <span>Update Password</span>
                  </button>
                </div>
              </form>

              <div className="remove-avatar-section" style={{ marginTop: 18 }}>
                <button
                  type="button"
                  id="btnProfileLogout"
                  className="btn-remove-avatar"
                  onClick={() => {
                    logout();
                    navigate('/login', {
                      replace: true,
                      state: { authNotice: 'You have been signed out safely.' },
                    });
                  }}
                >
                  <span>🚪</span>
                  <span>Sign Out of StudyCord</span>
                </button>
              </div>

              <div
                style={{
                  marginTop: 22,
                  padding: 16,
                  borderRadius: 10,
                  border: '1px solid rgba(239, 68, 68, 0.35)',
                  background: 'rgba(239, 68, 68, 0.06)',
                }}
              >
                <div style={{ fontWeight: 700, color: '#f87171', marginBottom: 4 }}>
                  Danger Zone — Delete Account
                </div>
                <p style={{ fontSize: '0.84rem', color: 'var(--text-secondary)', marginBottom: 14 }}>
                  Permanently delete your StudyCord account, profile, friendships, and messages. Enter
                  your password to verify your identity.
                </p>

                <form onSubmit={handleDeleteAccount} className="profile-settings-form">
                  <div className="form-group">
                    <label className="form-label" htmlFor="deleteAccountPassword">
                      CURRENT PASSWORD (IDENTITY CONFIRMATION) *
                    </label>
                    <input
                      type="password"
                      id="deleteAccountPassword"
                      className="form-control-dark"
                      placeholder="Enter your current password"
                      required
                      autoComplete="current-password"
                      value={deleteCurrentPassword}
                      onChange={(e) => setDeleteCurrentPassword(e.target.value)}
                    />
                  </div>

                  <div className="form-group">
                    <label className="form-label" htmlFor="deleteAccountConfirmText">
                      TYPE &quot;DELETE&quot; TO CONFIRM *
                    </label>
                    <input
                      type="text"
                      id="deleteAccountConfirmText"
                      className="form-control-dark"
                      placeholder="DELETE"
                      required
                      autoComplete="off"
                      value={deleteConfirmationText}
                      onChange={(e) => setDeleteConfirmationText(e.target.value)}
                    />
                  </div>

                  <div className="form-actions-bar">
                    <button
                      type="submit"
                      id="btnDeleteOwnAccount"
                      className="btn-remove-avatar"
                      style={{ borderColor: 'rgba(239, 68, 68, 0.6)', color: '#fca5a5' }}
                    >
                      <span>🗑️</span>
                      <span>Permanently Delete My Account</span>
                    </button>
                  </div>
                </form>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
