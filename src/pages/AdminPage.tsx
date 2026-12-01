import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { ApiError, apiRequest, formatUtcDate, getStatusColor } from '../services/apiClient';
import type { AdminOverview } from '../types/api';

export const AdminPage: React.FC = () => {
  const { user: currentAdmin } = useAuth();
  const [overview, setOverview] = useState<AdminOverview | null>(null);
  const [filterTerm, setFilterTerm] = useState('');
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    document.title = 'Admin Panel - StudyCord';
  }, []);

  const loadOverview = useCallback(async () => {
    try {
      const data = await apiRequest<AdminOverview>('/api/admin/overview');
      setOverview(data);
    } catch (err) {
      setErrorMessage(
        err instanceof ApiError
          ? err.message
          : 'Could not retrieve Admin overview from backend.',
      );
    }
  }, []);

  useEffect(() => {
    void loadOverview();
  }, [loadOverview]);

  const filteredUsers = useMemo(() => {
    const users = overview?.users ?? [];
    const term = filterTerm.trim().toLowerCase();
    if (!term) return users;
    return users.filter((u) =>
      `${u.username} ${u.email} ${u.role}`.toLowerCase().includes(term),
    );
  }, [overview, filterTerm]);

  const runAdminAction = async (
    path: string,
    method: 'POST' | 'PUT' | 'DELETE',
    body?: unknown,
    fallbackSuccess = 'Action completed.',
  ) => {
    setSuccessMessage(null);
    setErrorMessage(null);
    try {
      const res = await apiRequest<{ message?: string }>(path, {
        method,
        body: body ? JSON.stringify(body) : undefined,
      });
      setSuccessMessage(res?.message || fallbackSuccess);
      await loadOverview();
      if (path.includes('/servers/')) {
        window.dispatchEvent(new Event('studycord:refresh-servers'));
      }
    } catch (err) {
      setErrorMessage(err instanceof ApiError ? err.message : 'Admin action failed.');
    }
  };

  const stats = overview?.stats ?? {
    totalUsers: 0,
    adminCount: 0,
    lockedUsersCount: 0,
    onlineUsersCount: 0,
    totalServers: 0,
    totalChannels: 0,
    totalMessages: 0,
    totalFriendships: 0,
  };
  const servers = overview?.servers ?? [];

  return (
    <div className="profile-page-container">
      <div className="profile-subbar">
        <div className="profile-subbar-title">
          <span className="subbar-icon">🛡️</span>
          <div>
            <h1 className="subbar-heading">StudyCord Admin Panel</h1>
            <p className="subbar-subheading">
              Manage users, permissions, security lockouts, and study rooms across the platform.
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
        <div className="profile-alert profile-alert-success">
          <span className="alert-icon">✓</span>
          <div>
            <strong>Done:</strong> {successMessage}
          </div>
          <button type="button" className="alert-close" onClick={() => setSuccessMessage(null)}>
            ✕
          </button>
        </div>
      )}

      {errorMessage && (
        <div className="profile-alert profile-alert-error">
          <span className="alert-icon">⚠️</span>
          <div>
            <strong>Notice:</strong> {errorMessage}
          </div>
          <button type="button" className="alert-close" onClick={() => setErrorMessage(null)}>
            ✕
          </button>
        </div>
      )}

      {/* 1. PLATFORM STATS */}
      <div className="admin-stats-grid">
        <div className="admin-stat-card">
          <div className="admin-stat-label">USERS</div>
          <div className="admin-stat-value">{stats.totalUsers}</div>
          <div className="admin-stat-sub">
            {stats.onlineUsersCount} online &bull; {stats.adminCount} admin(s)
          </div>
        </div>
        <div className="admin-stat-card">
          <div className="admin-stat-label">LOCKED ACCOUNTS</div>
          <div className="admin-stat-value" style={{ color: '#fbbf24' }}>
            {stats.lockedUsersCount}
          </div>
          <div className="admin-stat-sub">After failed logins or admin block</div>
        </div>
        <div className="admin-stat-card">
          <div className="admin-stat-label">STUDY ROOMS</div>
          <div className="admin-stat-value" style={{ color: '#34d399' }}>
            {stats.totalServers}
          </div>
          <div className="admin-stat-sub">{stats.totalChannels} channels active</div>
        </div>
        <div className="admin-stat-card">
          <div className="admin-stat-label">MESSAGES &amp; RELATIONS</div>
          <div className="admin-stat-value" style={{ color: '#60a5fa' }}>
            {stats.totalMessages}
          </div>
          <div className="admin-stat-sub">{stats.totalFriendships} friendships</div>
        </div>
      </div>

      {/* 2. USER MANAGEMENT */}
      <div className="admin-sections-stack">
        <div className="settings-card">
          <div className="settings-card-header admin-card-header-flex">
            <div className="admin-card-title-row">
              <div
                className="header-icon-wrap"
                style={{ backgroundColor: 'rgba(16, 185, 129, 0.15)', color: '#34d399' }}
              >
                👥
              </div>
              <div>
                <h3 className="settings-card-title">
                  User Management ({overview?.users.length ?? 0})
                </h3>
                <p className="settings-card-desc">
                  Block accounts, promote/demote roles, or clean up test accounts.
                </p>
              </div>
            </div>
            <input
              type="text"
              id="adminUserSearch"
              className="form-control-dark admin-search-input"
              placeholder="🔍 Filter by name, email or role..."
              value={filterTerm}
              onChange={(e) => setFilterTerm(e.target.value)}
            />
          </div>

          <div className="admin-table-wrap">
            <table className="admin-table" id="adminUsersTable">
              <thead>
                <tr>
                  <th>User</th>
                  <th>Role</th>
                  <th>Status</th>
                  <th>Last Login</th>
                  <th>Security</th>
                  <th style={{ textAlign: 'right' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredUsers.map((user) => {
                  const isSelf = user.userId === currentAdmin?.userId;
                  const statusColor = getStatusColor(user.availabilityStatus);

                  return (
                    <tr key={user.userId} className="admin-user-row">
                      <td>
                        <div style={{ fontWeight: 600, color: 'var(--text-primary)' }}>
                          {user.username}{' '}
                          {isSelf && <span className="self-tag">(You)</span>}
                        </div>
                        <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                          {user.email}
                        </div>
                      </td>
                      <td>
                        <span className={user.role === 'Admin' ? 'role-badge-admin' : 'role-badge-student'}>
                          {user.role === 'Admin' ? '🛡️ Admin' : 'Student'}
                        </span>
                      </td>
                      <td>
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: '0.82rem' }}>
                          <span
                            style={{
                              width: 8,
                              height: 8,
                              borderRadius: '50%',
                              backgroundColor: statusColor,
                            }}
                          />
                          <span>{user.availabilityStatus}</span>
                        </span>
                      </td>
                      <td style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
                        {formatUtcDate(user.lastLoginAt, true)}
                      </td>
                      <td>
                        {user.isLocked ? (
                          <span className="status-locked-pill">🔒 Locked</span>
                        ) : (
                          <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                            {user.failedLoginAttempts} failed attempts
                          </span>
                        )}
                      </td>
                      <td style={{ textAlign: 'right' }}>
                        {!isSelf ? (
                          <div className="admin-actions-group">
                            <button
                              type="button"
                              className={`admin-action-btn ${user.isLocked ? 'admin-btn-unlock' : 'admin-btn-warn'}`}
                              onClick={() =>
                                void runAdminAction(
                                  `/api/admin/users/${user.userId}/toggle-lock`,
                                  'POST',
                                )
                              }
                            >
                              {user.isLocked ? '🔓 Unlock' : '🔒 Block'}
                            </button>

                            <button
                              type="button"
                              className="admin-action-btn"
                              onClick={() =>
                                void runAdminAction(
                                  `/api/admin/users/${user.userId}/role`,
                                  'PUT',
                                  { role: user.role === 'Admin' ? 'Student' : 'Admin' },
                                )
                              }
                            >
                              {user.role === 'Admin' ? '⬇ Make Student' : '⬆ Make Admin'}
                            </button>

                            <button
                              type="button"
                              className="admin-action-btn admin-btn-danger"
                              onClick={() => {
                                if (
                                  window.confirm(
                                    `Are you sure you want to permanently delete account '${user.username}'?`,
                                  )
                                ) {
                                  void runAdminAction(
                                    `/api/admin/users/${user.userId}`,
                                    'DELETE',
                                  );
                                }
                              }}
                            >
                              🗑️ Delete
                            </button>
                          </div>
                        ) : (
                          <span style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>
                            Active admin
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        {/* 3. STUDY ROOMS MANAGEMENT */}
        <div className="settings-card">
          <div className="settings-card-header">
            <div
              className="header-icon-wrap"
              style={{ backgroundColor: 'rgba(59, 130, 246, 0.15)', color: '#60a5fa' }}
            >
              🏛️
            </div>
            <div>
              <h3 className="settings-card-title">Manage Study Rooms ({servers.length})</h3>
              <p className="settings-card-desc">
                Overview of all study rooms created across the platform.
              </p>
            </div>
          </div>

          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Study Room</th>
                  <th>Owner</th>
                  <th>Members / Channels</th>
                  <th>Created</th>
                  <th style={{ textAlign: 'right' }}>Action</th>
                </tr>
              </thead>
              <tbody>
                {servers.map((server) => (
                  <tr key={server.serverId}>
                    <td>
                      <div style={{ fontWeight: 600, color: 'var(--text-primary)' }}>
                        {server.name}
                      </div>
                      <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                        {server.description || 'No description'}
                      </div>
                    </td>
                    <td style={{ fontSize: '0.85rem' }}>{server.ownerUsername}</td>
                    <td style={{ fontSize: '0.82rem', color: 'var(--text-secondary)' }}>
                      {server.membersCount} {server.membersCount === 1 ? 'member' : 'members'} &bull;{' '}
                      {server.channelsCount} {server.channelsCount === 1 ? 'channel' : 'channels'}
                    </td>
                    <td style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
                      {formatUtcDate(server.createdAt)}
                    </td>
                    <td style={{ textAlign: 'right' }}>
                      {server.name !== 'StudyCord' ? (
                        <button
                          type="button"
                          className="admin-action-btn admin-btn-danger"
                          onClick={() => {
                            if (
                              window.confirm(
                                `Delete study room '${server.name}' and all its messages?`,
                              )
                            ) {
                              void runAdminAction(`/api/admin/servers/${server.serverId}`, 'DELETE');
                            }
                          }}
                        >
                          🗑️ Delete
                        </button>
                      ) : (
                        <span style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>
                          Default server
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
};
