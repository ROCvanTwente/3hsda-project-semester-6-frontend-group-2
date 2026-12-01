import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ApiError, apiRequest } from '../services/apiClient';
import type { FriendItem, UserSearchResult } from '../types/api';

const AVATAR_COLORS: Record<string, string> = {
  Maya: '#f97316',
  Noah: '#3b82f6',
  Leo: '#10b981',
  Sarah: '#eab308',
  Lucas: '#8b5cf6',
  Emma: '#ec4899',
  Daan: '#06b6d4',
  Sanne: '#f43f5e',
  Liam: '#8b5cf6',
  Tess: '#10b981',
};

export const FriendsPage: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const activeTab = (searchParams.get('activeTab') ?? 'all').toLowerCase();

  const [allFriends, setAllFriends] = useState<FriendItem[]>([]);
  const [listFilter, setListFilter] = useState('');
  const [directUsername, setDirectUsername] = useState('');
  const [liveQuery, setLiveQuery] = useState('');
  const [searchResults, setSearchResults] = useState<UserSearchResult[]>([]);
  const [searching, setSearching] = useState(false);

  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const [confirmModal, setConfirmModal] = useState<{
    action: 'remove' | 'block';
    friendshipId: number;
    username: string;
  } | null>(null);

  useEffect(() => {
    document.title = 'Friends - StudyCord';
  }, []);

  const loadFriends = useCallback(async () => {
    try {
      const list = await apiRequest<FriendItem[]>('/api/friends');
      setAllFriends(list ?? []);
    } catch (err) {
      if (err instanceof ApiError) {
        setErrorMessage(err.message);
      }
    }
  }, []);

  const loadUserSearch = useCallback(async (q: string) => {
    setSearching(true);
    try {
      const users = await apiRequest<UserSearchResult[]>(
        `/api/friends/search?query=${encodeURIComponent(q)}`,
      );
      setSearchResults(users ?? []);
    } catch {
      // ignore transient error
    } finally {
      setSearching(false);
    }
  }, []);

  useEffect(() => {
    void loadFriends();
  }, [loadFriends]);

  useEffect(() => {
    if (activeTab !== 'add') return;
    const handle = setTimeout(() => {
      void loadUserSearch(liveQuery.trim());
    }, liveQuery.trim() === '' ? 0 : 200);
    return () => clearTimeout(handle);
  }, [activeTab, liveQuery, loadUserSearch]);

  useEffect(() => {
    if (!confirmModal) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setConfirmModal(null);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [confirmModal]);

  const setTab = (tab: string) => {
    setSuccessMessage(null);
    setErrorMessage(null);
    setSearchParams({ activeTab: tab });
  };

  const onlineCount = useMemo(
    () =>
      allFriends.filter((f) => f.friendshipStatus === 'Accepted' && f.onlineStatus === 'Online')
        .length,
    [allFriends],
  );
  const acceptedCount = useMemo(
    () => allFriends.filter((f) => f.friendshipStatus === 'Accepted').length,
    [allFriends],
  );
  const pendingCount = useMemo(
    () => allFriends.filter((f) => f.friendshipStatus === 'Pending').length,
    [allFriends],
  );
  const blockedCount = useMemo(
    () => allFriends.filter((f) => f.friendshipStatus === 'Blocked').length,
    [allFriends],
  );

  const displayedFriends = useMemo(() => {
    const tabFiltered = allFriends.filter((f) => {
      if (activeTab === 'online') {
        return f.friendshipStatus === 'Accepted' && f.onlineStatus === 'Online';
      }
      if (activeTab === 'pending') return f.friendshipStatus === 'Pending';
      if (activeTab === 'blocked') return f.friendshipStatus === 'Blocked';
      if (activeTab === 'add') return false;
      return f.friendshipStatus === 'Accepted';
    });

    const term = listFilter.trim().toLowerCase();
    if (!term) return tabFiltered;
    return tabFiltered.filter(
      (f) => f.username.toLowerCase().includes(term) || f.activity.toLowerCase().includes(term),
    );
  }, [allFriends, activeTab, listFilter]);

  const sendFriendRequest = async (targetUsername: string) => {
    setSuccessMessage(null);
    setErrorMessage(null);
    const trimmed = targetUsername.trim();
    if (!trimmed) {
      setErrorMessage('Please enter a valid username.');
      return;
    }

    try {
      const res = await apiRequest<{ message?: string }>('/api/friends/request', {
        method: 'POST',
        body: JSON.stringify({ targetUsername: trimmed }),
      });
      setSuccessMessage(res?.message || `Friend request sent to ${trimmed}!`);
      setDirectUsername('');
      await Promise.all([loadFriends(), loadUserSearch(liveQuery.trim())]);
    } catch (err) {
      setErrorMessage(err instanceof ApiError ? err.message : 'Unable to send friend request.');
    }
  };

  const handleFriendAction = async (
    endpoint: string,
    fallbackSuccess: string,
    nextTab?: string,
  ) => {
    setSuccessMessage(null);
    setErrorMessage(null);
    try {
      const res = await apiRequest<{ message?: string }>(endpoint, { method: 'POST' });
      setSuccessMessage(res?.message || fallbackSuccess);
      await loadFriends();
      if (activeTab === 'add') {
        await loadUserSearch(liveQuery.trim());
      }
      if (nextTab) {
        setSearchParams({ activeTab: nextTab });
      }
    } catch (err) {
      setErrorMessage(err instanceof ApiError ? err.message : 'Action failed.');
    }
  };

  return (
    <>
      <div className="friends-subbar">
        <div className="friends-title-wrap">
          <span>👥</span>
          <span>Friends</span>
        </div>

        <nav className="friends-tabs">
          <button
            type="button"
            className={`friends-tab ${activeTab === 'online' ? 'active' : ''}`}
            onClick={() => setTab('online')}
            style={{ background: activeTab === 'online' ? undefined : 'transparent', border: 'none' }}
          >
            <span>Online</span>
            <span className="friends-badge">{onlineCount}</span>
          </button>

          <button
            type="button"
            className={`friends-tab ${activeTab === 'all' ? 'active' : ''}`}
            onClick={() => setTab('all')}
            style={{ background: activeTab === 'all' ? undefined : 'transparent', border: 'none' }}
          >
            <span>All Friends</span>
            <span className="friends-badge">{acceptedCount}</span>
          </button>

          <button
            type="button"
            className={`friends-tab ${activeTab === 'pending' ? 'active' : ''}`}
            onClick={() => setTab('pending')}
            style={{ background: activeTab === 'pending' ? undefined : 'transparent', border: 'none' }}
          >
            <span>Pending</span>
            {pendingCount > 0 && (
              <span
                className="friends-badge"
                style={{ backgroundColor: 'rgba(251, 146, 60, 0.2)', color: '#fb923c' }}
              >
                {pendingCount}
              </span>
            )}
          </button>

          <button
            type="button"
            className={`friends-tab ${activeTab === 'blocked' ? 'active' : ''}`}
            onClick={() => setTab('blocked')}
            style={{ background: activeTab === 'blocked' ? undefined : 'transparent', border: 'none' }}
          >
            <span>Blocked</span>
            {blockedCount > 0 && (
              <span
                className="friends-badge"
                style={{ backgroundColor: 'var(--danger-bg)', color: 'var(--danger)' }}
              >
                {blockedCount}
              </span>
            )}
          </button>

          <button
            type="button"
            className={`btn-add-friend-pill ${activeTab === 'add' ? 'btn-add-friend-pill-active' : ''}`}
            style={{ marginLeft: 8, border: 'none' }}
            onClick={() => setTab('add')}
          >
            <span>+</span>
            <span>Add Friend</span>
          </button>
        </nav>
      </div>

      <div className="friends-content-area">
        {successMessage && (
          <div className="alert-success-banner">
            <span style={{ fontSize: '1.1rem' }}>✓</span>
            <div>
              <strong>Success!</strong> {successMessage}
            </div>
          </div>
        )}

        {errorMessage && (
          <div className="alert-error-banner">
            <span style={{ fontSize: '1.1rem' }}>⚠️</span>
            <div>
              <strong>Notice:</strong> {errorMessage}
            </div>
          </div>
        )}

        {activeTab === 'add' ? (
          <>
            <div className="add-friend-card">
              <h2 className="add-friend-title">ADD A FRIEND</h2>
              <p className="add-friend-subtitle">
                You can add a friend using their StudyCord username. Search for classmates or enter
                their name directly.
              </p>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void sendFriendRequest(directUsername);
                }}
                className="add-friend-form"
              >
                <div className="add-friend-input-wrapper">
                  <input
                    type="text"
                    id="directUsernameInput"
                    placeholder="Enter a username (e.g. Daan, Sanne, Liam)..."
                    className="add-friend-input"
                    autoComplete="off"
                    required
                    value={directUsername}
                    onChange={(e) => setDirectUsername(e.target.value)}
                  />
                  <button type="submit" id="btnSendRequest" className="btn-send-request">
                    Send Friend Request
                  </button>
                </div>
              </form>
            </div>

            <div className="user-search-section">
              <div className="friends-count-title" style={{ marginBottom: 10 }}>
                SEARCH CLASSMATES BY USERNAME
              </div>

              <div className="friends-search-box">
                <span>🔍</span>
                <input
                  type="text"
                  id="liveUserSearchInput"
                  placeholder="Type a username to search directly on StudyCord..."
                  className="friends-search-input"
                  autoComplete="off"
                  value={liveQuery}
                  onChange={(e) => setLiveQuery(e.target.value)}
                />
                {searching && (
                  <span style={{ fontSize: '0.85rem', color: 'var(--primary-green)' }}>
                    Searching...
                  </span>
                )}
              </div>

              <div id="liveSearchResultsContainer" className="search-results-list" style={{ marginTop: 14 }}>
                {searchResults.length === 0 ? (
                  <div className="friends-empty-box" style={{ padding: 24 }}>
                    <div style={{ fontSize: '1.5rem', marginBottom: 8 }}>🔍</div>
                    <div style={{ color: 'var(--text-primary)', fontWeight: 600 }}>No users found</div>
                    <div style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>
                      No one matching &quot;{liveQuery}&quot; was found.
                    </div>
                  </div>
                ) : (
                  <>
                    <div
                      style={{
                        fontSize: '0.78rem',
                        color: 'var(--text-muted)',
                        marginBottom: 8,
                        textTransform: 'uppercase',
                      }}
                    >
                      {liveQuery.trim() === ''
                        ? `CLASSMATES ON STUDYCORD (${searchResults.length})`
                        : `Found users (${searchResults.length})`}
                    </div>
                    {searchResults.map((u) => {
                      const avatarBg = AVATAR_COLORS[u.username] ?? '#3b82f6';
                      return (
                        <div
                          key={u.userId}
                          className="friend-row"
                          style={{ backgroundColor: 'var(--bg-card)', marginBottom: 8, borderRadius: 8 }}
                        >
                          <div className="friend-info-left">
                            <div className="friend-avatar-wrap">
                              <div className="friend-avatar-circle" style={{ backgroundColor: avatarBg }}>
                                {u.username.charAt(0).toUpperCase()}
                              </div>
                            </div>
                            <div className="friend-meta">
                              <div className="friend-name">{u.username}</div>
                              <div className="friend-subtext">{u.email}</div>
                            </div>
                          </div>
                          <div className="friend-actions-right">
                            {u.relationStatus === 'None' && (
                              <button
                                type="button"
                                className="btn-action-pill btn-action-add"
                                onClick={() => void sendFriendRequest(u.username)}
                              >
                                + Add Friend
                              </button>
                            )}
                            {u.relationStatus === 'Accepted' && (
                              <span className="status-badge-inline status-badge-accepted">
                                ✓ Already friends
                              </span>
                            )}
                            {u.relationStatus === 'PendingIncoming' && (
                              <button
                                type="button"
                                className="btn-action-pill btn-action-accept"
                                onClick={() =>
                                  void handleFriendAction(
                                    `/api/friends/accept/${u.friendshipId}`,
                                    'Friend request accepted!',
                                    'all',
                                  )
                                }
                              >
                                ✓ Accept
                              </button>
                            )}
                            {u.relationStatus === 'PendingOutgoing' && (
                              <span className="status-badge-inline status-badge-pending">
                                ⏳ Request sent
                              </span>
                            )}
                            {u.relationStatus === 'Blocked' && (
                              <span className="status-badge-inline status-badge-blocked">🚫 Blocked</span>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </>
                )}
              </div>
            </div>
          </>
        ) : (
          <>
            <div className="friends-search-box">
              <span>🔍</span>
              <input
                type="text"
                id="friendSearchInput"
                placeholder="Search this list by name or subject..."
                className="friends-search-input"
                autoComplete="off"
                value={listFilter}
                onChange={(e) => setListFilter(e.target.value)}
              />
            </div>

            <div className="friends-count-title">
              {activeTab === 'all' ? 'ALL FRIENDS' : activeTab.toUpperCase()} —{' '}
              <span id="displayedCount">{displayedFriends.length}</span>
            </div>

            {displayedFriends.length > 0 ? (
              <div className="friends-list" id="friendsListContainer">
                {displayedFriends.map((friend) => {
                  const avatarColor = AVATAR_COLORS[friend.username] ?? '#6366f1';
                  const isOnline = friend.onlineStatus.toLowerCase() === 'online';
                  return (
                    <div key={friend.friendshipId} className="friend-row">
                      <div className="friend-info-left">
                        <div className="friend-avatar-wrap">
                          <div
                            className="friend-avatar-circle"
                            style={{ backgroundColor: avatarColor }}
                          >
                            {friend.username.charAt(0).toUpperCase()}
                          </div>
                          <span
                            className={`status-dot-indicator ${isOnline ? 'online' : 'offline'}`}
                            title={friend.onlineStatus}
                          />
                        </div>

                        <div className="friend-meta">
                          <div className="friend-name">
                            {friend.username}{' '}
                            {friend.friendshipStatus === 'Blocked' && (
                              <span className="status-tag-blocked">(Blocked)</span>
                            )}
                            {friend.friendshipStatus === 'Pending' &&
                              (friend.isIncoming ? (
                                <span className="status-tag-pending-in">(Incoming request)</span>
                              ) : (
                                <span className="status-tag-pending-out">(Request sent)</span>
                              ))}
                          </div>
                          <div className="friend-subtext">{friend.activity}</div>
                        </div>
                      </div>

                      <div className="friend-actions-right">
                        {friend.friendshipStatus === 'Pending' ? (
                          friend.isIncoming ? (
                            <>
                              <button
                                type="button"
                                className="friend-action-btn btn-accept"
                                title="Accept request"
                                onClick={() =>
                                  void handleFriendAction(
                                    `/api/friends/accept/${friend.friendshipId}`,
                                    'Friend request accepted!',
                                    'all',
                                  )
                                }
                              >
                                <span>✓</span>
                              </button>
                              <button
                                type="button"
                                className="friend-action-btn btn-reject"
                                title="Decline request"
                                onClick={() =>
                                  void handleFriendAction(
                                    `/api/friends/reject/${friend.friendshipId}`,
                                    'Friend request declined.',
                                  )
                                }
                              >
                                <span>✕</span>
                              </button>
                            </>
                          ) : (
                            <button
                              type="button"
                              className="friend-action-btn btn-reject"
                              title="Cancel request"
                              onClick={() =>
                                void handleFriendAction(
                                  `/api/friends/reject/${friend.friendshipId}`,
                                  'Friend request cancelled.',
                                )
                              }
                            >
                              <span>✕</span>
                            </button>
                          )
                        ) : friend.friendshipStatus === 'Blocked' ? (
                          <button
                            type="button"
                            className="btn-action-pill btn-action-unblock"
                            title="Unblock user"
                            onClick={() =>
                              void handleFriendAction(
                                `/api/friends/unblock/${friend.friendshipId}`,
                                'User has been unblocked.',
                              )
                            }
                          >
                            Unblock
                          </button>
                        ) : (
                          <>
                            <Link
                              to={`/?dm=${encodeURIComponent(friend.username)}`}
                              title={`Send direct message to ${friend.username}`}
                              className="friend-action-btn"
                            >
                              <span>💬</span>
                            </Link>
                            <button
                              type="button"
                              className="friend-action-btn btn-remove"
                              title="Remove friend"
                              onClick={() =>
                                setConfirmModal({
                                  action: 'remove',
                                  friendshipId: friend.friendshipId,
                                  username: friend.username,
                                })
                              }
                            >
                              <span>✕</span>
                            </button>
                            <button
                              type="button"
                              className="friend-action-btn btn-block"
                              title="Block user"
                              onClick={() =>
                                setConfirmModal({
                                  action: 'block',
                                  friendshipId: friend.friendshipId,
                                  username: friend.username,
                                })
                              }
                            >
                              <span>🚫</span>
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="friends-empty-box">
                <div style={{ fontSize: '2.2rem', marginBottom: 12 }}>
                  {activeTab === 'pending' ? '⏳' : activeTab === 'blocked' ? '🛡️' : '👥'}
                </div>
                <div
                  style={{
                    fontWeight: 600,
                    fontSize: '1.05rem',
                    color: 'var(--text-primary)',
                    marginBottom: 6,
                  }}
                >
                  {activeTab === 'pending'
                    ? 'No pending friend requests'
                    : activeTab === 'blocked'
                      ? 'You have no blocked users'
                      : 'No friends found in this list'}
                </div>
                <div style={{ fontSize: '0.85rem' }}>
                  {activeTab === 'pending'
                    ? 'When someone sends you a request, it will appear here.'
                    : activeTab === 'blocked'
                      ? 'Users you block can no longer send you messages and will appear here.'
                      : "Invite classmates via '+ Add Friend' to study together!"}
                </div>
              </div>
            )}
          </>
        )}
      </div>

      {/* Confirmation Modal */}
      {confirmModal && (
        <div
          id="confirmActionModal"
          className="modal-overlay"
          style={{ display: 'flex' }}
          onClick={() => setConfirmModal(null)}
        >
          <div
            className="studycord-modal-card"
            style={{ maxWidth: 440 }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="studycord-modal-header" style={{ textAlign: 'left', padding: '24px 26px 14px 26px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 8 }}>
                <span style={{ fontSize: '1.35rem' }}>
                  {confirmModal.action === 'remove' ? '👤' : '🚫'}
                </span>
                <h2 className="studycord-modal-title" style={{ fontSize: '1.22rem', margin: 0 }}>
                  {confirmModal.action === 'remove' ? 'Remove Friend' : 'Block User'}
                </h2>
              </div>
              <p
                className="studycord-modal-subtitle"
                style={{ fontSize: '0.92rem', color: 'var(--text-secondary)', lineHeight: 1.5 }}
              >
                {confirmModal.action === 'remove' ? (
                  <>
                    Are you sure you want to remove{' '}
                    <strong style={{ color: 'var(--text-primary)', fontWeight: 700 }}>
                      {confirmModal.username}
                    </strong>{' '}
                    from your friends list? You can always add this classmate again later.
                  </>
                ) : (
                  <>
                    Are you sure you want to block{' '}
                    <strong style={{ color: 'var(--text-primary)', fontWeight: 700 }}>
                      {confirmModal.username}
                    </strong>
                    ? Blocked users will no longer be able to send you private messages.
                  </>
                )}
              </p>
            </div>

            <div
              className="studycord-modal-footer"
              style={{
                padding: '16px 26px',
                justifyContent: 'flex-end',
                gap: 12,
                backgroundColor: '#171c1b',
              }}
            >
              <button
                type="button"
                className="studycord-btn-secondary"
                onClick={() => setConfirmModal(null)}
              >
                Cancel
              </button>
              <button
                type="button"
                className="studycord-btn-danger"
                onClick={async () => {
                  const target = confirmModal;
                  setConfirmModal(null);
                  if (target.action === 'remove') {
                    await handleFriendAction(
                      `/api/friends/remove/${target.friendshipId}`,
                      'Friend has been removed.',
                    );
                  } else {
                    await handleFriendAction(
                      `/api/friends/block/${target.friendshipId}`,
                      'User has been blocked.',
                      'blocked',
                    );
                  }
                }}
              >
                {confirmModal.action === 'remove' ? 'Remove Friend' : 'Block User'}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
