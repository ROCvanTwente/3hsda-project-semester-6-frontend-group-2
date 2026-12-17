import React, { useCallback, useEffect, useState } from 'react';
import { ApiError, apiRequest } from '../services/apiClient';
import type {
  ServerMember,
  ServerRoleItem,
  ServerRolesResponse,
  UpsertServerRolePayload,
} from '../types/api';

interface ServerRolesSectionProps {
  serverId: number;
  serverName: string;
  members: ServerMember[];
  currentUserRole: string;
  onRolesChanged: () => void;
}

const PRESET_COLORS = [
  '#34d399',
  '#3b82f6',
  '#8b5cf6',
  '#f59e0b',
  '#ec4899',
  '#ef4444',
  '#14b8a6',
  '#94a3b8',
];

const EMPTY_FORM: UpsertServerRolePayload = {
  name: '',
  color: '#34d399',
  canManageRoles: false,
  canManageChannels: false,
  canManageInvites: false,
  canKickMembers: false,
};

function countPermissions(role: ServerRoleItem): number {
  return (
    Number(role.canManageRoles) +
    Number(role.canManageChannels) +
    Number(role.canManageInvites) +
    Number(role.canKickMembers)
  );
}

export const ServerRolesSection: React.FC<ServerRolesSectionProps> = ({
  serverId,
  serverName,
  members,
  currentUserRole,
  onRolesChanged,
}) => {
  const [roles, setRoles] = useState<ServerRoleItem[]>([]);
  const [canManageRoles, setCanManageRoles] = useState(false);
  const [selectedRoleId, setSelectedRoleId] = useState<number | 'new' | null>(null);
  const [form, setForm] = useState<UpsertServerRolePayload>(EMPTY_FORM);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const callerIsOwnerOrAdmin = ['owner', 'admin'].includes(currentUserRole.toLowerCase());

  const loadRoles = useCallback(async () => {
    setLoading(true);
    setErrorMessage(null);
    try {
      const resp = await apiRequest<ServerRolesResponse>(`/api/roles/server/${serverId}`);
      const list = resp?.roles ?? [];
      setRoles(list);
      setCanManageRoles(Boolean(resp?.canManageRoles));
      setSelectedRoleId((prev) => {
        if (prev === 'new') return 'new';
        if (typeof prev === 'number' && list.some((r) => r.id === prev)) return prev;
        return list[0]?.id ?? null;
      });
    } catch (err) {
      setErrorMessage(
        err instanceof ApiError ? err.message : 'Unable to load roles for this study room.',
      );
    } finally {
      setLoading(false);
    }
  }, [serverId]);

  useEffect(() => {
    void loadRoles();
  }, [loadRoles]);

  const selectedRole =
    typeof selectedRoleId === 'number' ? roles.find((r) => r.id === selectedRoleId) ?? null : null;

  useEffect(() => {
    if (selectedRoleId === 'new') {
      setForm(EMPTY_FORM);
    } else if (selectedRole) {
      setForm({
        name: selectedRole.name,
        color: selectedRole.color,
        canManageRoles: selectedRole.canManageRoles,
        canManageChannels: selectedRole.canManageChannels,
        canManageInvites: selectedRole.canManageInvites,
        canKickMembers: selectedRole.canKickMembers,
      });
    }
  }, [selectedRoleId, selectedRole]);

  const notifyUpdated = () => {
    window.dispatchEvent(new Event('studycord:refresh-servers'));
    onRolesChanged();
  };

  const handleStartNewRole = () => {
    setFeedback(null);
    setErrorMessage(null);
    setSelectedRoleId('new');
    setForm(EMPTY_FORM);
  };

  const handleSaveRole = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canManageRoles) return;

    const trimmedName = form.name.trim();
    if (trimmedName.length < 2 || trimmedName.length > 50) {
      setErrorMessage('Role name must be between 2 and 50 characters.');
      return;
    }

    setSaving(true);
    setFeedback(null);
    setErrorMessage(null);
    try {
      const payload: UpsertServerRolePayload = {
        ...form,
        name: trimmedName,
      };
      if (selectedRoleId === 'new') {
        const created = await apiRequest<ServerRoleItem>(`/api/roles/server/${serverId}`, {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        await loadRoles();
        setSelectedRoleId(created.id);
        setFeedback(`Role '${created.name}' has been created.`);
      } else if (typeof selectedRoleId === 'number') {
        const updated = await apiRequest<ServerRoleItem>(`/api/roles/${selectedRoleId}`, {
          method: 'PUT',
          body: JSON.stringify(payload),
        });
        await loadRoles();
        setFeedback(`Role '${updated.name}' has been updated.`);
      }
      notifyUpdated();
    } catch (err) {
      setErrorMessage(err instanceof ApiError ? err.message : 'Unable to save role.');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteRole = async () => {
    if (!selectedRole || !canManageRoles) return;
    if (
      !window.confirm(
        `Are you sure you want to delete the role '${selectedRole.name}'? It will be removed from all members.`,
      )
    ) {
      return;
    }

    setSaving(true);
    setFeedback(null);
    setErrorMessage(null);
    try {
      await apiRequest(`/api/roles/${selectedRole.id}`, { method: 'DELETE' });
      const deletedName = selectedRole.name;
      setSelectedRoleId(null);
      await loadRoles();
      setFeedback(`Role '${deletedName}' has been deleted.`);
      notifyUpdated();
    } catch (err) {
      setErrorMessage(err instanceof ApiError ? err.message : 'Unable to delete role.');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleMemberAssignment = async (member: ServerMember, isAssigned: boolean) => {
    if (!selectedRole || !canManageRoles) return;
    setErrorMessage(null);
    setFeedback(null);
    try {
      if (isAssigned) {
        await apiRequest(`/api/roles/${selectedRole.id}/assign/${member.userId}`, {
          method: 'DELETE',
        });
        setFeedback(`Removed '${selectedRole.name}' from ${member.username}.`);
      } else {
        await apiRequest(`/api/roles/${selectedRole.id}/assign/${member.userId}`, {
          method: 'POST',
        });
        setFeedback(`Assigned '${selectedRole.name}' to ${member.username}.`);
      }
      await loadRoles();
      notifyUpdated();
    } catch (err) {
      setErrorMessage(err instanceof ApiError ? err.message : 'Unable to update member role.');
    }
  };

  return (
    <div className="settings-card" id="serverRolesCard" style={{ marginTop: 20 }}>
      <div className="settings-card-header">
        <div
          className="header-icon-wrap"
          style={{ backgroundColor: 'rgba(139, 92, 246, 0.16)', color: '#c4b5fd' }}
        >
          🛡
        </div>
        <div style={{ flex: 1 }}>
          <h3 className="settings-card-title">Roles &amp; Permissions — {serverName}</h3>
          <p className="settings-card-desc">
            Create custom roles with colors and permissions, then assign them to members.
          </p>
        </div>
        {canManageRoles && (
          <button
            type="button"
            id="btnNewRole"
            className="btn-save-profile"
            style={{ whiteSpace: 'nowrap' }}
            onClick={handleStartNewRole}
          >
            <span>+</span>
            <span>New Role</span>
          </button>
        )}
      </div>

      <div className="settings-card-body">
        {!canManageRoles && !loading && (
          <div className="profile-alert" style={{ marginBottom: 14, color: '#cbd5e1' }}>
            <span className="alert-icon">🔒</span>
            <span>You need the Manage Roles permission to create, edit, or assign roles.</span>
          </div>
        )}

        {feedback && (
          <div className="profile-alert profile-alert-success" id="roleFeedbackAlert">
            <span className="alert-icon">✓</span>
            <span>{feedback}</span>
          </div>
        )}

        {errorMessage && (
          <div className="profile-alert profile-alert-error" id="roleErrorAlert">
            <span className="alert-icon">⚠</span>
            <span>{errorMessage}</span>
          </div>
        )}

        {loading ? (
          <p style={{ color: 'var(--text-muted)', fontSize: '0.88rem' }}>Loading roles...</p>
        ) : (
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))',
              gap: 16,
              alignItems: 'start',
            }}
          >
            {/* Left column: Role list */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              <div className="form-label" style={{ marginBottom: 2 }}>
                CUSTOM ROLES ({roles.length})
              </div>
              {roles.length === 0 ? (
                <div className="friends-empty-box" style={{ padding: 16 }}>
                  <div style={{ fontWeight: 600, color: 'var(--text-primary)', marginBottom: 4 }}>
                    No custom roles yet
                  </div>
                  <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>
                    {canManageRoles
                      ? 'Click "New Role" to create your first custom role.'
                      : 'Server administrators have not created any custom roles yet.'}
                  </div>
                </div>
              ) : (
                roles.map((role) => {
                  const isActive = selectedRoleId === role.id;
                  return (
                    <button
                      key={role.id}
                      type="button"
                      className="role-list-item"
                      onClick={() => {
                        setFeedback(null);
                        setErrorMessage(null);
                        setSelectedRoleId(role.id);
                      }}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: 10,
                        width: '100%',
                        padding: '10px 12px',
                        borderRadius: 10,
                        border: isActive
                          ? `1px solid ${role.color}`
                          : '1px solid var(--border-color)',
                        backgroundColor: isActive ? 'rgba(255,255,255,0.06)' : 'var(--bg-input)',
                        color: 'var(--text-primary)',
                        cursor: 'pointer',
                        textAlign: 'left',
                      }}
                    >
                      <span style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
                        <span
                          style={{
                            width: 12,
                            height: 12,
                            borderRadius: '50%',
                            backgroundColor: role.color,
                            flexShrink: 0,
                          }}
                        />
                        <span
                          style={{
                            fontWeight: 600,
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                            whiteSpace: 'nowrap',
                          }}
                        >
                          {role.name}
                        </span>
                      </span>
                      <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)', flexShrink: 0 }}>
                        {countPermissions(role)} perms &bull; {role.memberCount}{' '}
                        {role.memberCount === 1 ? 'member' : 'members'}
                      </span>
                    </button>
                  );
                })
              )}
            </div>

            {/* Right column: Editor / Viewer */}
            {(selectedRoleId === 'new' || selectedRole) && (
              <div
                style={{
                  backgroundColor: 'var(--bg-input)',
                  border: '1px solid var(--border-color)',
                  borderRadius: 12,
                  padding: 16,
                }}
              >
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 8,
                    marginBottom: 14,
                  }}
                >
                  <strong style={{ fontSize: '0.96rem' }}>
                    {selectedRoleId === 'new' ? 'Create New Role' : `Edit Role: ${selectedRole?.name}`}
                  </strong>
                  <span
                    className="badge"
                    style={{
                      backgroundColor: `${form.color}26`,
                      color: form.color,
                      border: `1px solid ${form.color}66`,
                    }}
                  >
                    {form.name.trim() || 'Role Preview'}
                  </span>
                </div>

                <form onSubmit={handleSaveRole} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                  <div>
                    <label htmlFor="roleNameInput" className="form-label">
                      ROLE NAME
                    </label>
                    <input
                      id="roleNameInput"
                      type="text"
                      className="form-control-dark"
                      placeholder="e.g. Study Coach"
                      maxLength={50}
                      value={form.name}
                      disabled={!canManageRoles || saving}
                      onChange={(e) => setForm((prev) => ({ ...prev, name: e.target.value }))}
                    />
                  </div>

                  <div>
                    <label htmlFor="roleColorInput" className="form-label">
                      ROLE COLOR
                    </label>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                      <input
                        id="roleColorInput"
                        type="color"
                        value={form.color}
                        disabled={!canManageRoles || saving}
                        onChange={(e) => setForm((prev) => ({ ...prev, color: e.target.value }))}
                        style={{
                          width: 42,
                          height: 36,
                          border: '1px solid var(--border-color)',
                          borderRadius: 8,
                          background: 'transparent',
                          cursor: canManageRoles ? 'pointer' : 'default',
                          padding: 2,
                        }}
                      />
                      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                        {PRESET_COLORS.map((hex) => (
                          <button
                            key={hex}
                            type="button"
                            disabled={!canManageRoles || saving}
                            aria-label={`Select color ${hex}`}
                            onClick={() => setForm((prev) => ({ ...prev, color: hex }))}
                            style={{
                              width: 24,
                              height: 24,
                              borderRadius: '50%',
                              backgroundColor: hex,
                              border: form.color.toLowerCase() === hex ? '2px solid #fff' : '1px solid rgba(255,255,255,0.2)',
                              cursor: canManageRoles ? 'pointer' : 'default',
                            }}
                          />
                        ))}
                      </div>
                    </div>
                  </div>

                  <div>
                    <div className="form-label" style={{ marginBottom: 8 }}>
                      PERMISSIONS
                    </div>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                      <label style={{ display: 'flex', alignItems: 'flex-start', gap: 10, cursor: canManageRoles ? 'pointer' : 'default' }}>
                        <input
                          id="permManageRoles"
                          type="checkbox"
                          checked={form.canManageRoles}
                          disabled={!canManageRoles || saving}
                          onChange={(e) =>
                            setForm((prev) => ({ ...prev, canManageRoles: e.target.checked }))
                          }
                          style={{ marginTop: 3 }}
                        />
                        <span>
                          <strong style={{ display: 'block', fontSize: '0.88rem' }}>Manage Roles</strong>
                          <small style={{ color: 'var(--text-muted)' }}>
                            Create, edit, delete, and assign custom roles.
                          </small>
                        </span>
                      </label>

                      <label style={{ display: 'flex', alignItems: 'flex-start', gap: 10, cursor: canManageRoles ? 'pointer' : 'default' }}>
                        <input
                          id="permManageChannels"
                          type="checkbox"
                          checked={form.canManageChannels}
                          disabled={!canManageRoles || saving}
                          onChange={(e) =>
                            setForm((prev) => ({ ...prev, canManageChannels: e.target.checked }))
                          }
                          style={{ marginTop: 3 }}
                        />
                        <span>
                          <strong style={{ display: 'block', fontSize: '0.88rem' }}>Manage Channels</strong>
                          <small style={{ color: 'var(--text-muted)' }}>
                            Create, rename, and delete text channels in this study room.
                          </small>
                        </span>
                      </label>

                      <label style={{ display: 'flex', alignItems: 'flex-start', gap: 10, cursor: canManageRoles ? 'pointer' : 'default' }}>
                        <input
                          id="permManageInvites"
                          type="checkbox"
                          checked={form.canManageInvites}
                          disabled={!canManageRoles || saving}
                          onChange={(e) =>
                            setForm((prev) => ({ ...prev, canManageInvites: e.target.checked }))
                          }
                          style={{ marginTop: 3 }}
                        />
                        <span>
                          <strong style={{ display: 'block', fontSize: '0.88rem' }}>Manage Invites</strong>
                          <small style={{ color: 'var(--text-muted)' }}>
                            Create, view, and revoke server invite links.
                          </small>
                        </span>
                      </label>

                      <label style={{ display: 'flex', alignItems: 'flex-start', gap: 10, cursor: canManageRoles ? 'pointer' : 'default' }}>
                        <input
                          id="permKickMembers"
                          type="checkbox"
                          checked={form.canKickMembers}
                          disabled={!canManageRoles || saving}
                          onChange={(e) =>
                            setForm((prev) => ({ ...prev, canKickMembers: e.target.checked }))
                          }
                          style={{ marginTop: 3 }}
                        />
                        <span>
                          <strong style={{ display: 'block', fontSize: '0.88rem' }}>Kick Members</strong>
                          <small style={{ color: 'var(--text-muted)' }}>
                            Remove regular members from this study room.
                          </small>
                        </span>
                      </label>
                    </div>
                  </div>

                  {canManageRoles && (
                    <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap', paddingTop: 4 }}>
                      <button
                        type="submit"
                        id="btnSaveRole"
                        className="btn-save-profile"
                        disabled={saving}
                      >
                        {saving
                          ? 'Saving...'
                          : selectedRoleId === 'new'
                            ? 'Create Role'
                            : 'Save Changes'}
                      </button>

                      {selectedRole && (
                        <button
                          type="button"
                          id="btnDeleteRole"
                          className="admin-action-btn admin-btn-danger"
                          disabled={saving}
                          onClick={() => void handleDeleteRole()}
                        >
                          Delete Role
                        </button>
                      )}
                    </div>
                  )}
                </form>

                {/* Member assignments for existing role */}
                {selectedRole && (
                  <div
                    style={{
                      marginTop: 18,
                      paddingTop: 14,
                      borderTop: '1px solid var(--border-color)',
                    }}
                  >
                    <div className="form-label" style={{ marginBottom: 8 }}>
                      ASSIGN TO MEMBERS
                    </div>
                    {members.length === 0 ? (
                      <p style={{ color: 'var(--text-muted)', fontSize: '0.82rem', margin: 0 }}>
                        No members found.
                      </p>
                    ) : (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                        {members.map((member) => {
                          const isAssigned = (member.customRoles ?? []).some(
                            (r) => r.id === selectedRole.id,
                          );
                          const targetIsPrivileged = ['owner', 'admin'].includes(
                            member.role.toLowerCase(),
                          );
                          const canModifyTarget =
                            canManageRoles && (callerIsOwnerOrAdmin || !targetIsPrivileged);

                          return (
                            <div
                              key={member.userId}
                              style={{
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'space-between',
                                gap: 10,
                                padding: '6px 10px',
                                borderRadius: 8,
                                backgroundColor: 'rgba(255,255,255,0.03)',
                                border: '1px solid rgba(255,255,255,0.06)',
                              }}
                            >
                              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                                <span style={{ fontWeight: 500, fontSize: '0.88rem' }}>
                                  {member.username}
                                </span>
                                <span className="badge bg-secondary" style={{ fontSize: '0.7rem' }}>
                                  {member.role}
                                </span>
                              </div>
                              {canModifyTarget ? (
                                <button
                                  type="button"
                                  data-role-assign-user={member.username}
                                  className={
                                    isAssigned
                                      ? 'admin-action-btn admin-btn-danger'
                                      : 'btn-action-pill btn-action-add'
                                  }
                                  onClick={() => void handleToggleMemberAssignment(member, isAssigned)}
                                >
                                  {isAssigned ? 'Remove' : '+ Assign'}
                                </button>
                              ) : (
                                <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                                  {isAssigned ? 'Assigned' : '—'}
                                </span>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
