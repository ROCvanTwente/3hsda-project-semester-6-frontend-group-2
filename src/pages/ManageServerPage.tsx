import React, { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ServerInvitesSection } from '../components/ServerInvitesSection';
import { ServerRolesSection } from '../components/ServerRolesSection';
import { ApiError, apiRequest, formatUtcDate } from '../services/apiClient';
import type { ServerMembersResponse } from '../types/api';

interface ServerInfo {
  name: string;
}

export const ManageServerPage: React.FC = () => {
  const { serverId } = useParams<{ serverId: string }>();
  const navigate = useNavigate();

  const [serverName, setServerName] = useState('Server');
  const [membersData, setMembersData] = useState<ServerMembersResponse | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    if (!serverId) return;
    try {
      const serverInfo = await apiRequest<ServerInfo>(`/api/servers/${serverId}`);
      setServerName(serverInfo?.name || 'Server');
      document.title = `Manage server members - ${serverInfo?.name || 'Server'} - StudyCord`;

      const membersResp = await apiRequest<ServerMembersResponse>(`/api/servers/${serverId}/members`);
      setMembersData(membersResp);
    } catch (err) {
      setErrorMessage(
        err instanceof ApiError ? err.message : 'Could not retrieve server members.',
      );
    }
  }, [serverId]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleDeleteServer = async () => {
    if (
      !window.confirm(
        `Are you sure you want to permanently delete the study room ${serverName}? All associated channels and messages will also be deleted.`,
      )
    ) {
      return;
    }
    setSuccessMessage(null);
    setErrorMessage(null);
    try {
      await apiRequest(`/api/servers/${serverId}`, { method: 'DELETE' });
      window.dispatchEvent(new Event('studycord:refresh-servers'));
      navigate('/');
    } catch (err) {
      setErrorMessage(
        err instanceof ApiError ? err.message : 'The study room could not be deleted.',
      );
    }
  };

  const handleUpdateRole = async (userId: number, username: string, newRole: string) => {
    const confirmText =
      newRole === 'Admin'
        ? `Make ${username} an administrator?`
        : `Are you sure you want to revoke the administrator role from ${username}?`;
    if (!window.confirm(confirmText)) return;

    setSuccessMessage(null);
    setErrorMessage(null);
    try {
      await apiRequest(`/api/servers/${serverId}/members/${userId}/role`, {
        method: 'PUT',
        body: JSON.stringify({ role: newRole }),
      });
      setSuccessMessage(
        newRole === 'Admin'
          ? 'The user has been made an administrator.'
          : 'The administrator role has been revoked.',
      );
      await loadData();
    } catch (err) {
      setErrorMessage(
        err instanceof ApiError
          ? err.message
          : 'The role could not be updated. Only the server owner can appoint administrators.',
      );
    }
  };

  const handleRemoveMember = async (userId: number, username: string) => {
    if (!window.confirm(`Are you sure you want to remove ${username} from this server?`)) return;

    setSuccessMessage(null);
    setErrorMessage(null);
    try {
      await apiRequest(`/api/servers/${serverId}/members/${userId}`, { method: 'DELETE' });
      setSuccessMessage('The member has been removed from the server.');
      await loadData();
    } catch (err) {
      setErrorMessage(
        err instanceof ApiError
          ? err.message
          : 'The member could not be removed. Check your permissions.',
      );
    }
  };

  const currentUserRole = membersData?.currentUserRole ?? '';
  const canRemoveMembers = membersData?.canRemoveMembers ?? false;
  const canAssignAdmin = membersData?.canAssignAdmin ?? false;
  const canManageInvites =
    membersData?.canManageInvites ??
    ['owner', 'admin', 'moderator'].includes(currentUserRole.toLowerCase());
  const members = membersData?.members ?? [];

  return (
    <div
      style={{
        minHeight: '100%',
        background: '#000',
        color: '#fff',
        padding: '1.5rem',
        borderRadius: '0.5rem',
      }}
    >
      <div className="container-fluid py-4" style={{ maxWidth: 1000 }}>
        <div className="d-flex justify-content-between align-items-center flex-wrap gap-3 mb-4">
          <div>
            <h1 className="h3 mb-1" style={{ color: '#fff' }}>
              Manage server members
            </h1>
            <p className="mb-0" style={{ color: '#b8b8b8' }}>
              {serverName}
            </p>
          </div>
          <div className="d-flex flex-wrap gap-2">
            <Link
              to={`/?serverName=${encodeURIComponent(serverName)}`}
              className="btn btn-outline-light"
            >
              Back to study room
            </Link>
            {currentUserRole.toLowerCase() === 'owner' && (
              <button type="button" className="btn btn-danger" onClick={handleDeleteServer}>
                Delete study room
              </button>
            )}
          </div>
        </div>

        {successMessage && (
          <div className="alert alert-success" role="alert">
            {successMessage}
          </div>
        )}
        {errorMessage && (
          <div className="alert alert-danger" role="alert">
            {errorMessage}
          </div>
        )}

        <div className="card shadow-sm" style={{ background: '#111', borderColor: '#383838' }}>
          <div
            className="card-header d-flex justify-content-between align-items-center"
            style={{ background: '#111', borderColor: '#383838', color: '#fff' }}
          >
            <strong>Members ({members.length})</strong>
            <span className="badge bg-secondary">Your role: {currentUserRole || 'Member'}</span>
          </div>
          <div className="card-body p-0" style={{ background: '#111' }}>
            {members.length === 0 ? (
              <p className="p-3 mb-0" style={{ color: '#fff' }}>
                No server members were found.
              </p>
            ) : (
              <div className="table-responsive">
                <table
                  className="table table-hover align-middle mb-0"
                  style={
                    {
                      '--bs-table-bg': '#111',
                      '--bs-table-color': '#fff',
                      '--bs-table-border-color': '#383838',
                      '--bs-table-hover-bg': '#222',
                      '--bs-table-hover-color': '#fff',
                    } as React.CSSProperties
                  }
                >
                  <thead>
                    <tr>
                      <th style={{ background: '#1b1b1b', color: '#fff' }}>User</th>
                      <th style={{ background: '#1b1b1b', color: '#fff' }}>Role</th>
                      <th style={{ background: '#1b1b1b', color: '#fff' }}>Member since</th>
                      {(canRemoveMembers || canAssignAdmin) && (
                        <th style={{ background: '#1b1b1b', color: '#fff' }}>Actions</th>
                      )}
                    </tr>
                  </thead>
                  <tbody>
                    {members.map((member) => (
                      <tr key={member.userId}>
                        <td>{member.username}</td>
                        <td>
                          <div className="d-flex flex-wrap align-items-center gap-1">
                            {member.role === 'Owner' ? (
                              <span className="badge bg-primary">Owner</span>
                            ) : member.role === 'Admin' ? (
                              <span className="badge bg-success">Administrator</span>
                            ) : (
                              <span className="badge bg-secondary">Member</span>
                            )}
                            {(member.customRoles ?? []).map((customRole) => (
                              <span
                                key={customRole.id}
                                className="badge"
                                style={{
                                  backgroundColor: `${customRole.color}26`,
                                  color: customRole.color,
                                  border: `1px solid ${customRole.color}66`,
                                }}
                              >
                                {customRole.name}
                              </span>
                            ))}
                          </div>
                        </td>
                        <td>{formatUtcDate(member.joinedAt)}</td>
                        {(canRemoveMembers || canAssignAdmin) && (
                          <td>
                            {member.role !== 'Owner' && (
                              <div className="d-flex flex-wrap gap-2">
                                {canAssignAdmin &&
                                  (member.role === 'Admin' ? (
                                    <button
                                      type="button"
                                      className="btn btn-sm btn-outline-warning"
                                      onClick={() =>
                                        void handleUpdateRole(member.userId, member.username, 'Member')
                                      }
                                    >
                                      Revoke administrator role
                                    </button>
                                  ) : (
                                    <button
                                      type="button"
                                      className="btn btn-sm btn-outline-success"
                                      onClick={() =>
                                        void handleUpdateRole(member.userId, member.username, 'Admin')
                                      }
                                    >
                                      Make administrator
                                    </button>
                                  ))}
                                {canRemoveMembers && (member.role !== 'Admin' || canAssignAdmin) && (
                                  <button
                                    type="button"
                                    className="btn btn-sm btn-outline-danger"
                                    onClick={() => void handleRemoveMember(member.userId, member.username)}
                                  >
                                    Remove
                                  </button>
                                )}
                              </div>
                            )}
                          </td>
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>

        <p className="small mt-3" style={{ color: '#b8b8b8' }}>
          Only the server owner can promote members to administrator or revoke that role.
          Administrators can remove regular members. The server owner cannot be removed.
        </p>

        {serverId && (
          <ServerRolesSection
            serverId={Number(serverId)}
            serverName={serverName}
            members={members}
            currentUserRole={currentUserRole}
            onRolesChanged={() => void loadData()}
          />
        )}

        {canManageInvites && serverId && (
          <ServerInvitesSection serverId={Number(serverId)} serverName={serverName} />
        )}
      </div>
    </div>
  );
};
