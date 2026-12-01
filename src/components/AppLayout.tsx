import React, { useCallback, useEffect, useState } from 'react';
import { Link, Outlet, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { apiRequest, getStatusColor, resolveMediaUrl } from '../services/apiClient';
import type { ServerSummary } from '../types/api';

const DM_SHORTCUTS = [
  { username: 'Noah', color: '#3b82f6', initial: 'N', sub: 'Math B • Online' },
  { username: 'Leo', color: '#10b981', initial: 'L', sub: 'Data structures • Online' },
  { username: 'Lucas', color: '#8b5cf6', initial: 'L', sub: 'Study room • Online' },
  { username: 'Sanne', color: '#ec4899', initial: 'S', sub: 'English • Offline' },
];

export const AppLayout: React.FC = () => {
  const { user, isAdmin, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [servers, setServers] = useState<ServerSummary[]>([]);

  const loadServers = useCallback(async () => {
    try {
      const list = await apiRequest<ServerSummary[]>('/api/servers');
      setServers(list ?? []);
    } catch {
      // ignore transient network errors
    }
  }, []);

  useEffect(() => {
    void loadServers();
  }, [loadServers, location.pathname]);

  useEffect(() => {
    const handleRefresh = () => {
      void loadServers();
    };
    window.addEventListener('studycord:refresh-servers', handleRefresh);
    return () => window.removeEventListener('studycord:refresh-servers', handleRefresh);
  }, [loadServers]);

  const handleLogout = () => {
    logout();
    navigate('/login', {
      replace: true,
      state: { authNotice: 'You have been signed out safely.' },
    });
  };

  const currentUsername = user?.username || 'Student';
  const currentInitial = currentUsername.charAt(0).toUpperCase() || 'S';
  const statusColor = getStatusColor(user?.availabilityStatus);
  const customStatusText = user?.customStatus?.trim() || user?.availabilityStatus || 'Online';
  const avatarSrc = resolveMediaUrl(user?.avatarUrl);

  const activeDm = searchParams.get('dm') ?? '';
  const activeView = searchParams.get('view') ?? '';
  const activeServerName = searchParams.get('serverName') ?? '';
  const isHome = location.pathname === '/' && !activeDm && activeView !== 'chats';
  const isChats = location.pathname === '/' && (Boolean(activeDm) || activeView === 'chats');

  return (
    <div className="studycord-app">
      {/* 1. TOP HEADER BAR */}
      <header className="studycord-topbar">
        <Link to="/" className="topbar-brand">
          <div className="brand-icon">📖</div>
          <span className="brand-name">StudyCord</span>
        </Link>

        <nav className="topbar-tabs">
          <Link to="/" className="topbar-tab active">
            Study space
          </Link>
          <a href="#discover" onClick={(e) => e.preventDefault()} className="topbar-tab">
            Discover
          </a>
          <a href="#shared-files" onClick={(e) => e.preventDefault()} className="topbar-tab">
            Shared Files
          </a>
        </nav>

        <div className="topbar-actions">
          <div className="search-box">
            <span>🔍</span>
            <input type="text" placeholder="Search..." className="search-input" />
          </div>
          <button type="button" className="icon-btn" title="Notifications">
            🔔
          </button>
          <Link
            to="/profile"
            className="topbar-profile-link"
            id="topbarProfileLink"
            title="My Profile & Status Settings"
          >
            <div className="topbar-avatar-badge-wrap">
              <div className="topbar-avatar-circle" id="topbarAvatarContainer">
                {avatarSrc ? <img src={avatarSrc} alt={currentUsername} /> : currentInitial}
              </div>
              <span
                className="topbar-status-dot"
                id="topbarStatusDot"
                style={{ backgroundColor: statusColor }}
                title={`Status: ${user?.availabilityStatus ?? 'Online'}`}
              />
            </div>
            <span className="topbar-username-text" id="topbarUsername">
              {currentUsername}
            </span>
          </Link>
          <button
            type="button"
            id="btnTopbarLogout"
            className="icon-btn btn-logout-icon"
            title="Sign out of StudyCord"
            aria-label="Sign out"
            onClick={handleLogout}
          >
            🚪
          </button>
        </div>
      </header>

      {/* 2. WORKSPACE AREA (3 Columns) */}
      <div className="studycord-workspace">
        {/* COLUMN 1: LEFT NAVIGATION SIDEBAR */}
        <aside className="sidebar-left">
          <div className="nav-group">
            <Link to="/" className={`nav-link-item ${isHome ? 'active' : ''}`}>
              <span className="nav-link-icon">🏠</span>
              <span>Home</span>
            </Link>
            <Link
              to="/friends"
              className={`nav-link-item ${location.pathname.startsWith('/friends') ? 'active' : ''}`}
            >
              <span className="nav-link-icon">👥</span>
              <span>Friends</span>
            </Link>
            <a href="#coach" onClick={(e) => e.preventDefault()} className="nav-link-item">
              <span className="nav-link-icon">✨</span>
              <span>Study Coach</span>
            </a>
            <Link to="/?view=chats" className={`nav-link-item ${isChats ? 'active' : ''}`}>
              <span className="nav-link-icon">💬</span>
              <span>Private chats</span>
            </Link>
            <a href="#discover" onClick={(e) => e.preventDefault()} className="nav-link-item">
              <span className="nav-link-icon">🔍</span>
              <span>Discover</span>
            </a>
            <a href="#files" onClick={(e) => e.preventDefault()} className="nav-link-item">
              <span className="nav-link-icon">📁</span>
              <span>Shared Files</span>
            </a>
            <a href="#calendar" onClick={(e) => e.preventDefault()} className="nav-link-item">
              <span className="nav-link-icon">📅</span>
              <span>Calendar</span>
            </a>
            {isAdmin && (
              <Link
                to="/admin"
                id="navAdminPanel"
                className={`nav-link-item ${location.pathname.startsWith('/admin') ? 'active' : ''}`}
              >
                <span className="nav-link-icon">🛡️</span>
                <span>Admin Panel</span>
              </Link>
            )}
          </div>

          {/* MY STUDY ROOMS */}
          <div className="sidebar-section-header">
            <span className="sidebar-section-title">MY STUDY ROOMS</span>
            <Link to="/servers/create" className="add-room-btn" title="Create a study room">
              +
            </Link>
          </div>

          <div className="room-list">
            {servers.length === 0 ? (
              <div className="room-details">
                <span className="room-sub">No study rooms found yet.</span>
              </div>
            ) : (
              servers.map((server) => {
                const initials = server.name
                  .split(/\s+/)
                  .filter(Boolean)
                  .slice(0, 2)
                  .map((w) => w.charAt(0).toUpperCase())
                  .join('');

                return (
                  <Link
                    key={server.id}
                    to={`/?serverName=${encodeURIComponent(server.name)}`}
                    className={`room-item ${activeServerName === server.name ? 'active' : ''}`}
                  >
                    <div className="room-badge">{initials}</div>
                    <div className="room-details">
                      <span className="room-name">{server.name}</span>
                      <span className="room-sub">
                        {server.description?.trim() ? server.description : 'Study room'}
                      </span>
                    </div>
                  </Link>
                );
              })
            )}
          </div>

          <Link to="/servers/create" className="create-room-link">
            <span style={{ fontSize: '1.1rem', lineHeight: 1 }}>+</span>
            <span>Create a study room</span>
          </Link>

          {/* DIRECT MESSAGES */}
          <div className="sidebar-section-header" style={{ marginTop: 16 }}>
            <span className="sidebar-section-title">DIRECT MESSAGES</span>
            <Link to="/?view=chats" className="add-room-btn" title="All private chats">
              💬
            </Link>
          </div>

          <div className="room-list">
            {DM_SHORTCUTS.map((dm) => (
              <Link
                key={dm.username}
                to={`/?dm=${encodeURIComponent(dm.username)}`}
                className={`room-item ${activeDm === dm.username ? 'active' : ''}`}
              >
                <div className="room-badge" style={{ backgroundColor: dm.color }}>
                  {dm.initial}
                </div>
                <div className="room-details">
                  <span className="room-name">{dm.username}</span>
                  <span className="room-sub">{dm.sub}</span>
                </div>
              </Link>
            ))}
          </div>

          {/* 4 Day Study Streak Widget */}
          <div className="streak-card">
            <div className="streak-header">
              <span>🔥</span>
              <span>4 day study streak</span>
            </div>
            <div className="streak-sub">You focused for 6h 20m this week</div>
            <div className="streak-dots">
              <div className="streak-dot done" title="Monday">✓</div>
              <div className="streak-dot done" title="Tuesday">✓</div>
              <div className="streak-dot done" title="Wednesday">✓</div>
              <div className="streak-dot done" title="Thursday">✓</div>
              <div className="streak-dot" title="Friday">F</div>
              <div className="streak-dot" title="Saturday">S</div>
              <div className="streak-dot" title="Sunday">S</div>
            </div>
          </div>

          {/* USER CONTROL PANEL */}
          <div className="sidebar-user-panel">
            <Link to="/profile" className="sidebar-user-info" title="Manage Profile & Status">
              <div className="sidebar-avatar-wrap">
                <div className="sidebar-avatar-circle" id="sidebarAvatarContainer">
                  {avatarSrc ? <img src={avatarSrc} alt={currentUsername} /> : currentInitial}
                </div>
                <span
                  className="sidebar-status-dot"
                  id="sidebarStatusDot"
                  style={{ backgroundColor: statusColor }}
                  title={`Status: ${user?.availabilityStatus ?? 'Online'}`}
                />
              </div>
              <div className="sidebar-user-details">
                <span className="sidebar-username" id="sidebarUsername">
                  {currentUsername}
                </span>
                <span className="sidebar-user-status" id="sidebarUserStatus">
                  {customStatusText}
                </span>
              </div>
            </Link>
            <div className="sidebar-user-actions" style={{ gap: 4 }}>
              <Link to="/profile" className="sidebar-action-btn" title="User Settings">
                ⚙️
              </Link>
              <button
                type="button"
                id="btnSidebarLogout"
                className="sidebar-action-btn"
                title="Sign out"
                onClick={handleLogout}
              >
                🚪
              </button>
            </div>
          </div>

          {/* User Settings link */}
          <Link
            to="/profile"
            className={`nav-link-item ${location.pathname.startsWith('/profile') ? 'active' : ''}`}
            style={{ marginTop: 4 }}
          >
            <span className="nav-link-icon">⚙️</span>
            <span>User Settings</span>
          </Link>
        </aside>

        {/* COLUMN 2: CENTER CHAT / STUDY ROOM AREA */}
        <main className="center-room-area" role="main">
          <Outlet />
        </main>

        {/* COLUMN 3: RIGHT WIDGETS SIDEBAR */}
        <aside className="sidebar-right">
          <div className="widget-card">
            <div className="widget-header-title">STUDY TOGETHER</div>
            <div className="focus-illustration">💻 🌿 ☕</div>
            <h3 className="focus-title">Find your focus</h3>
            <div className="focus-sub">
              Start a quiet timer and let your study circle keep you company.
            </div>
            <button type="button" className="btn-start-focus">
              <span>⏱️</span>
              <span>Start a 50 min block</span>
            </button>
          </div>

          <div className="widget-card">
            <div className="studying-header">
              <div className="studying-title-row">
                <span className="live-dot" />
                <span>Studying now</span>
              </div>
              <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>4 people</span>
            </div>

            {[
              { name: 'Maya', task: 'Calculus', time: '23 min', color: '#f97316', initial: 'M' },
              { name: 'Noah', task: 'Calculus', time: '18 min', color: '#3b82f6', initial: 'N' },
              { name: 'Leo', task: 'Data structures', time: '31 min', color: '#10b981', initial: 'L' },
              { name: 'Sarah', task: 'Biology', time: '7 min', color: '#eab308', initial: 'S' },
            ].map((student) => (
              <div key={student.name} className="studying-user-row">
                <div className="studying-user-left">
                  <div className="studying-avatar" style={{ backgroundColor: student.color }}>
                    {student.initial}
                  </div>
                  <div>
                    <div className="studying-user-name">{student.name}</div>
                    <div className="studying-user-task">{student.task}</div>
                  </div>
                </div>
                <span className="studying-time">{student.time}</span>
              </div>
            ))}
          </div>

          <div>
            <div className="widget-header-title" style={{ marginBottom: 8 }}>
              NEXT UP
            </div>
            <div className="nextup-card">
              <div className="date-badge">
                <div>NOV</div>
                <div style={{ fontSize: '1.1rem' }}>18</div>
              </div>
              <div style={{ flex: 1 }}>
                <div style={{ fontWeight: 600, fontSize: '0.9rem', color: 'var(--text-primary)' }}>
                  Focus Friday
                </div>
                <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                  3:00 PM &bull; 30 mins
                </div>
              </div>
              <span style={{ color: 'var(--text-muted)' }}>&gt;</span>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
};
