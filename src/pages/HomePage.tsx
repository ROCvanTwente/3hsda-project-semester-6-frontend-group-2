import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { HubConnection, HubConnectionBuilder, HubConnectionState } from '@microsoft/signalr';
import { ServerInvitesSection } from '../components/ServerInvitesSection';
import { useAuth } from '../context/AuthContext';
import { ApiError, apiRequest, buildApiUrl, loadStoredSession } from '../services/apiClient';
import type { ChannelItem, ChatMessage, FriendItem, ServerSummary } from '../types/api';

interface DmMessage {
  id: string;
  sender: string;
  time: string;
  text: string;
  own: boolean;
}

interface ActionModalState {
  title: string;
  description: string;
  hasInput: boolean;
  multiline: boolean;
  value: string;
  confirmText: string;
  danger: boolean;
  onConfirm: (inputValue: string) => Promise<void> | void;
}

const AVATAR_COLORS: Record<string, string> = {
  Maya: '#f97316',
  Noah: '#3b82f6',
  Leo: '#10b981',
  Sarah: '#eab308',
  Lucas: '#8b5cf6',
  Sanne: '#ec4899',
  Daan: '#ef4444',
  Emma: '#ef4444',
};

const FALLBACK_CHATS: Array<{
  userId: number;
  username: string;
  onlineStatus: string;
  activity: string;
  lastMessage: string;
  lastMessageTime: string;
}> = [
  {
    userId: 3,
    username: 'Noah',
    onlineStatus: 'Online',
    activity: 'Mathematics B exam practice',
    lastMessage: 'Hi! Have you already started preparing for Mathematics B?',
    lastMessageTime: '09:18',
  },
  {
    userId: 4,
    username: 'Leo',
    onlineStatus: 'Online',
    activity: 'Data structures & C#',
    lastMessage: '',
    lastMessageTime: '',
  },
  {
    userId: 6,
    username: 'Lucas',
    onlineStatus: 'Online',
    activity: 'General study room',
    lastMessage: '',
    lastMessageTime: '',
  },
  {
    userId: 9,
    username: 'Sanne',
    onlineStatus: 'Offline',
    activity: 'English exam training',
    lastMessage: '',
    lastMessageTime: '',
  },
];

export const HomePage: React.FC = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const dmUser = searchParams.get('dm') ?? '';
  const isDm = Boolean(dmUser);
  const isChatsView = searchParams.get('view') === 'chats';
  const queryServerName = searchParams.get('serverName') ?? '';
  const queryChannelIdRaw = searchParams.get('channelId');
  const queryChannelId = queryChannelIdRaw ? Number(queryChannelIdRaw) : null;

  // DM & Chats state
  const [friends, setFriends] = useState<FriendItem[]>([]);
  const [dmInput, setDmInput] = useState('');
  const [dmCustomMessages, setDmCustomMessages] = useState<Record<string, DmMessage[]>>({});
  const dmFeedRef = useRef<HTMLDivElement | null>(null);

  // Channel Chat state
  const [servers, setServers] = useState<ServerSummary[]>([]);
  const [allChannels, setAllChannels] = useState<ChannelItem[]>([]);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [messageInput, setMessageInput] = useState('');
  // Keeps selected files ready to send with the message.
  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
  const [chatError, setChatError] = useState<string | null>(null);
  const [sendingMessage, setSendingMessage] = useState(false);
  const [openMenuMessageId, setOpenMenuMessageId] = useState<number | null>(null);
  const [menuOpensUp, setMenuOpensUp] = useState(false);
  const [actionModal, setActionModal] = useState<ActionModalState | null>(null);
  const [modalValue, setModalValue] = useState('');
  const [showInviteModal, setShowInviteModal] = useState(false);

  const chatFeedRef = useRef<HTMLDivElement | null>(null);
  const messageTextareaRef = useRef<HTMLTextAreaElement | null>(null);
  // Opens the device file picker.
  const messageFileInputRef = useRef<HTMLInputElement | null>(null);
  const signalRConnectionRef = useRef<HubConnection | null>(null);

  const loadFriends = useCallback(async () => {
    try {
      const list = await apiRequest<FriendItem[]>('/api/friends?status=all');
      setFriends(list ?? []);
    } catch {
      // fallback safely
    }
  }, []);

  const loadWorkspace = useCallback(async () => {
    try {
      const [srvList, chList] = await Promise.all([
        apiRequest<ServerSummary[]>('/api/servers'),
        apiRequest<ChannelItem[]>('/api/channels'),
      ]);
      setServers(srvList ?? []);
      setAllChannels(chList ?? []);
    } catch {
      // handled safely
    }
  }, []);

  useEffect(() => {
    if (isDm || isChatsView) {
      void loadFriends();
    } else {
      void loadWorkspace();
    }
  }, [isDm, isChatsView, loadFriends, loadWorkspace]);

  // Derived DM data
  const blockedUsernames = useMemo(
    () =>
      friends
        .filter((f) => f.friendshipStatus === 'Blocked')
        .map((f) => f.username.toLowerCase()),
    [friends],
  );

  const isDmBlocked =
    isDm &&
    (blockedUsernames.includes(dmUser.toLowerCase()) ||
      dmUser.toLowerCase() === 'daan' ||
      dmUser.toLowerCase() === 'emma');

  const activeChats = useMemo(() => {
    const accepted = friends
      .filter((f) => f.friendshipStatus === 'Accepted')
      .map((f) => ({
        userId: f.userId,
        username: f.username,
        onlineStatus: f.onlineStatus,
        activity: f.activity,
        lastMessage:
          f.username.toLowerCase() === 'noah'
            ? 'Hi! Have you already started preparing for Mathematics B?'
            : '',
        lastMessageTime: f.username.toLowerCase() === 'noah' ? '09:18' : '',
      }));
    return accepted.length > 0 ? accepted : FALLBACK_CHATS;
  }, [friends]);

  // Derived Server / Channel state
  const { selectedServerId, canModerateChannel, canManageServerMembers, scopedChannels } = useMemo(() => {
    const matchedServer = queryServerName
      ? servers.find((s) => s.name.toLowerCase() === queryServerName.toLowerCase())
      : undefined;

    let serverId: number | null = matchedServer?.id ?? null;
    if (!serverId && queryChannelId) {
      const ch = allChannels.find((c) => c.id === queryChannelId);
      if (ch) serverId = ch.serverId;
    }

    const filtered = serverId
      ? allChannels.filter((c) => c.serverId === serverId)
      : queryServerName
        ? allChannels.filter((c) => c.serverName.toLowerCase() === queryServerName.toLowerCase())
        : allChannels;

    const currentCh =
      (queryChannelId ? filtered.find((c) => c.id === queryChannelId) : undefined) ?? filtered[0];

    const finalServerId = serverId ?? currentCh?.serverId ?? null;
    const finalServer = servers.find((s) => s.id === finalServerId);
    const role = (finalServer?.currentUserRole ?? '').toLowerCase();

    const canManage = role === 'owner' || role === 'admin';
    const canMod = currentCh
      ? currentCh.canModerate
      : role === 'owner' || role === 'admin' || role === 'moderator';

    return {
      selectedServerId: finalServerId,
      canModerateChannel: canMod,
      canManageServerMembers: canManage,
      scopedChannels: filtered,
    };
  }, [servers, allChannels, queryServerName, queryChannelId]);

  const selectedChannel = useMemo(() => {
    if (queryChannelId) {
      const found = scopedChannels.find((c) => c.id === queryChannelId);
      if (found) return found;
    }
    return scopedChannels[0] ?? null;
  }, [scopedChannels, queryChannelId]);

  // Prevents files selected for one channel from carrying over to another.
  useEffect(() => {
    setSelectedFiles([]);
  }, [selectedChannel?.id]);

  const activeServerDisplayName =
    selectedChannel?.serverName || queryServerName || 'StudyCord';

  useEffect(() => {
    if (isDm) {
      document.title = `Chat with ${dmUser} - StudyCord`;
    } else if (isChatsView) {
      document.title = 'Private Chats - StudyCord';
    } else {
      document.title = `${activeServerDisplayName} - StudyCord`;
    }
  }, [isDm, dmUser, isChatsView, activeServerDisplayName]);

  // Load channel messages
  useEffect(() => {
    if (isDm || isChatsView || !selectedChannel) {
      setMessages([]);
      return;
    }

    let cancelled = false;
    setChatError(null);
    apiRequest<ChatMessage[]>(`/api/messages/channel/${selectedChannel.id}`)
      .then((list) => {
        if (!cancelled) {
          setMessages(list ?? []);
          requestAnimationFrame(() => {
            if (chatFeedRef.current) {
              chatFeedRef.current.scrollTop = chatFeedRef.current.scrollHeight;
            }
          });
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setChatError(err instanceof Error ? err.message : 'Unable to load messages.');
        }
      });

    return () => {
      cancelled = true;
    };
  }, [isDm, isChatsView, selectedChannel?.id]);

  // SignalR live channel connection
  useEffect(() => {
    if (isDm || isChatsView || !selectedChannel) return;

    const channelId = selectedChannel.id;
    let disposed = false;

    const connection = new HubConnectionBuilder()
      .withUrl(buildApiUrl('/hubs/chat'), {
        accessTokenFactory: () => loadStoredSession()?.token ?? '',
      })
      .withAutomaticReconnect()
      .build();

    signalRConnectionRef.current = connection;

    connection.on('MessageReceived', (incoming: ChatMessage) => {
      if (incoming.channelId !== channelId) return;
      setMessages((prev) => {
        if (prev.some((m) => m.id === incoming.id)) return prev;
        return [...prev, incoming];
      });
      requestAnimationFrame(() => {
        if (chatFeedRef.current) {
          chatFeedRef.current.scrollTop = chatFeedRef.current.scrollHeight;
        }
      });
    });

    connection.on('MessageUpdated', (updated: ChatMessage) => {
      if (updated.channelId !== channelId) return;
      setMessages((prev) => prev.map((m) => (m.id === updated.id ? updated : m)));
    });

    connection.on('MessageDeleted', (deletedId: number) => {
      setMessages((prev) => prev.filter((m) => m.id !== deletedId));
    });

    connection.onreconnected(async () => {
      if (!disposed) {
        await connection.invoke('JoinChannel', channelId).catch(() => {});
      }
    });

    const startConnection = async () => {
      try {
        await connection.start();
        if (!disposed) {
          await connection.invoke('JoinChannel', channelId);
        }
      } catch {
        if (!disposed) {
          setChatError('Real-time connection unavailable. Messages will still be saved.');
        }
      }
    };

    void startConnection();

    return () => {
      disposed = true;
      if (connection.state !== HubConnectionState.Disconnected) {
        void connection.stop().catch(() => {});
      }
    };
  }, [isDm, isChatsView, selectedChannel?.id]);

  // Close message action menus on outside click
  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (!target?.closest('.message-actions')) {
        setOpenMenuMessageId(null);
      }
    };
    document.addEventListener('click', onDocClick);
    return () => document.removeEventListener('click', onDocClick);
  }, []);

  // Channel modal & CRUD actions
  const openModal = (config: ActionModalState) => {
    setModalValue(config.value);
    setActionModal(config);
  };

  const handleCreateChannel = (targetServerId: number) => {
    openModal({
      title: 'Create text channel',
      description: 'Choose a name for your new text channel.',
      hasInput: true,
      multiline: false,
      value: '',
      confirmText: 'Create channel',
      danger: false,
      onConfirm: async (rawName) => {
        const normalized = rawName.trim().replace(/^#+/, '');
        if (!normalized) {
          setChatError('Channel name cannot be empty.');
          return;
        }
        const created = await apiRequest<{ id: number }>('/api/channels', {
          method: 'POST',
          body: JSON.stringify({ serverId: targetServerId, name: normalized }),
        });
        await loadWorkspace();
        setSearchParams({ channelId: String(created.id) });
      },
    });
  };

  const handleEditChannel = (channel: ChannelItem) => {
    openModal({
      title: 'Edit channel',
      description: 'Choose a new name for this text channel.',
      hasInput: true,
      multiline: false,
      value: channel.name,
      confirmText: 'Save changes',
      danger: false,
      onConfirm: async (rawName) => {
        const normalized = rawName.trim().replace(/^#+/, '');
        if (!normalized) {
          setChatError('Channel name cannot be empty.');
          return;
        }
        await apiRequest(`/api/channels/${channel.id}`, {
          method: 'PUT',
          body: JSON.stringify({ name: normalized }),
        });
        await loadWorkspace();
      },
    });
  };

  const handleDeleteChannel = (channel: ChannelItem) => {
    openModal({
      title: 'Delete channel?',
      description: 'This channel and all its messages will be permanently deleted.',
      hasInput: false,
      multiline: false,
      value: '',
      confirmText: 'Delete channel',
      danger: true,
      onConfirm: async () => {
        await apiRequest(`/api/channels/${channel.id}`, { method: 'DELETE' });
        await loadWorkspace();
        navigate('/');
      },
    });
  };

  // Checks file types and sizes before adding them to the selection.
  const handleSelectMessageFiles = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    const allowed = [".png", ".jpg", ".jpeg", ".gif", ".webp", ".pdf", ".txt", ".csv", ".doc", ".docx", ".xls", ".xlsx", ".ppt", ".pptx", ".zip"];
    const validFiles: File[] = [];

    for (const file of files) {
      const extension = file.name.substring(file.name.lastIndexOf(".")).toLowerCase();
      if (!allowed.includes(extension)) {
        setChatError(`File type for '${file.name}' is not allowed.`);
      } else if (file.size > 10 * 1024 * 1024) {
        setChatError(`'${file.name}' is larger than 10 MB.`);
      } else {
        validFiles.push(file);
      }
    }

    setSelectedFiles((current) => {
      const combined = [...current, ...validFiles];
      if (combined.length > 5) {
        setChatError("You can attach up to 5 files per message.");
        return combined.slice(0, 5);
      }
      return combined;
    });
    e.target.value = "";
  };

  // Removes a file before the message is sent.
  const handleRemoveMessageFile = (indexToRemove: number) => {
    setSelectedFiles((current) => current.filter((_, index) => index !== indexToRemove));
  };

  // Downloads an attachment through the authenticated API.
  const handleDownloadAttachment = async (attachmentId: number, fileName: string) => {
    try {
      const session = loadStoredSession();
      const response = await fetch(buildApiUrl(`/api/messages/attachments/${attachmentId}/download`), {
        headers: session?.token ? { Authorization: `Bearer ${session.token}` } : {},
      });
      if (!response.ok) throw new Error("Unable to download this file.");
      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = fileName;
      link.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      setChatError(err instanceof Error ? err.message : "Unable to download this file.");
    }
  };

  const handleSendMessage = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!selectedChannel) return;

    const trimmed = messageInput.trim();
    if (!trimmed && selectedFiles.length === 0) {
      setChatError('Add a message or select at least one file.');
      messageTextareaRef.current?.focus();
      return;
    }

    setSendingMessage(true);
    setChatError(null);
    try {
      const formData = new FormData();
      formData.append("content", trimmed || "Shared file(s)");
      selectedFiles.forEach((file) => formData.append("files", file));
      const created = await apiRequest<ChatMessage>(`/api/messages/channel/${selectedChannel.id}/with-files`, {
        method: 'POST',
        body: formData,
      });
      setMessages((prev) => (prev.some((m) => m.id === created.id) ? prev : [...prev, created]));
      setMessageInput('');
      setSelectedFiles([]);
      if (messageTextareaRef.current) {
        messageTextareaRef.current.style.height = 'auto';
      }
      requestAnimationFrame(() => {
        if (chatFeedRef.current) {
          chatFeedRef.current.scrollTop = chatFeedRef.current.scrollHeight;
        }
        messageTextareaRef.current?.focus();
      });
    } catch (err) {
      setChatError(err instanceof Error ? err.message : 'Unable to send message.');
    } finally {
      setSendingMessage(false);
    }
  };

  const handleEditMessage = (msg: ChatMessage) => {
    setOpenMenuMessageId(null);
    openModal({
      title: 'Edit message',
      description: 'Make changes to your message.',
      hasInput: true,
      multiline: true,
      value: msg.content,
      confirmText: 'Save changes',
      danger: false,
      onConfirm: async (rawContent) => {
        if (!rawContent.trim()) {
          setChatError('A message cannot be empty.');
          return;
        }
        const updated = await apiRequest<ChatMessage>(`/api/messages/${msg.id}`, {
          method: 'PUT',
          body: JSON.stringify({ content: rawContent }),
        });
        setMessages((prev) => prev.map((m) => (m.id === updated.id ? updated : m)));
        setChatError(null);
      },
    });
  };

  const handleDeleteMessage = (msg: ChatMessage) => {
    setOpenMenuMessageId(null);
    openModal({
      title: 'Delete message?',
      description: 'This message will be permanently deleted.',
      hasInput: false,
      multiline: false,
      value: '',
      confirmText: 'Delete message',
      danger: true,
      onConfirm: async () => {
        await apiRequest(`/api/messages/${msg.id}`, { method: 'DELETE' });
        setMessages((prev) => prev.filter((m) => m.id !== msg.id));
        setChatError(null);
      },
    });
  };

  const sendDmMessage = () => {
    if (!dmUser || isDmBlocked) return;
    const text = dmInput.trim();
    if (!text) return;
    const timeNow = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    const entry: DmMessage = {
      id: `${Date.now()}`,
      sender: `You (${user?.username ?? 'Student'})`,
      time: timeNow,
      text,
      own: true,
    };
    setDmCustomMessages((prev) => ({
      ...prev,
      [dmUser]: [...(prev[dmUser] ?? []), entry],
    }));
    setDmInput('');
    requestAnimationFrame(() => {
      if (dmFeedRef.current) {
        dmFeedRef.current.scrollTop = dmFeedRef.current.scrollHeight;
      }
    });
  };

  // ==================== 1. SPECIFIC PRIVATE CHAT WITH FRIEND ====================
  if (isDm) {
    const friendColor = AVATAR_COLORS[dmUser] ?? '#6366f1';
    const dmList = dmCustomMessages[dmUser] ?? [];

    return (
      <>
        <div className="room-header-bar">
          <div className="room-header-left">
            <span
              className="room-category-pill"
              style={{
                backgroundColor: 'rgba(99, 102, 241, 0.15)',
                color: '#818cf8',
                borderColor: 'rgba(99, 102, 241, 0.3)',
              }}
            >
              DIRECT MESSAGE
            </span>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, margin: '4px 0' }}>
              <div
                className="friend-avatar-circle"
                style={{ backgroundColor: friendColor, width: 32, height: 32, fontSize: '0.85rem' }}
              >
                {dmUser.charAt(0).toUpperCase()}
              </div>
              <h1 className="room-main-title" style={{ margin: 0 }}>
                @{dmUser}
              </h1>
            </div>
            <p className="room-description">
              {isDmBlocked ? (
                <span style={{ color: 'var(--danger)' }}>🚫 This user is currently blocked.</span>
              ) : (
                <span>
                  Private chat with {dmUser}. Send messages, discuss assignments, and study together.
                </span>
              )}
            </p>
          </div>

          <div className="room-header-right">
            <Link to="/?view=chats" className="btn-pill-action" title="Back to all private conversations">
              <span>💬</span>
              <span>All chats</span>
            </Link>
            <Link to="/friends" className="btn-pill-action" title="Go to friends list">
              <span>👥</span>
              <span>Friends</span>
            </Link>
            <div className="live-pill">
              <span
                className="live-dot"
                style={isDmBlocked ? { backgroundColor: '#ef4444' } : undefined}
              />
              <span>{isDmBlocked ? 'Blocked' : 'Online'}</span>
            </div>
          </div>
        </div>

        <div className="room-feed" id="chatFeedContainer" ref={dmFeedRef}>
          {isDmBlocked && (
            <div className="alert-error-banner" style={{ margin: '10px 0' }}>
              <span style={{ fontSize: '1.2rem' }}>🚫</span>
              <div>
                <strong>User is blocked:</strong> You can no longer send or receive private messages with{' '}
                {dmUser}. Go to the{' '}
                <Link to="/friends?activeTab=blocked" style={{ color: '#fff', textDecoration: 'underline' }}>
                  Blocked
                </Link>{' '}
                tab to unblock them.
              </div>
            </div>
          )}

          <div className="room-welcome-hero">
            <div className="hero-icon-box" style={{ backgroundColor: friendColor, color: '#fff' }}>
              {dmUser.charAt(0).toUpperCase()}
            </div>
            <div className="hero-content">
              <span className="hero-tag">DIRECT CHAT WITH {dmUser.toUpperCase()}</span>
              <h2 className="hero-title">This is the beginning of your chat history with {dmUser}.</h2>
              <p className="hero-sub">
                Send a message to study together, ask questions about assignments, or share notes.
              </p>
            </div>
          </div>

          <div className="date-divider">
            <span className="date-divider-text">Today</span>
          </div>

          <div id="messagesList" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            {dmUser.toLowerCase() === 'noah' ? (
              <>
                <div className="chat-message-row">
                  <div
                    className="friend-avatar-circle"
                    style={{ backgroundColor: '#3b82f6', width: 36, height: 36 }}
                  >
                    N
                  </div>
                  <div className="chat-message-bubble">
                    <div className="chat-message-sender">
                      Noah <span className="chat-message-time">09:15</span>
                    </div>
                    <div className="chat-message-text">
                      Hi! Have you already started preparing for Mathematics B?
                    </div>
                  </div>
                </div>
                <div className="chat-message-row own-message">
                  <div className="chat-message-bubble own">
                    <div className="chat-message-sender">
                      You ({user?.username ?? 'Student'}) <span className="chat-message-time">09:18</span>
                    </div>
                    <div className="chat-message-text">
                      Yes, I&apos;m working on trigonometry practice exams right now!
                    </div>
                  </div>
                </div>
              </>
            ) : (
              dmList.length === 0 && (
                <div className="empty-room-text" id="emptyNotice">
                  No previous messages with {dmUser} yet. Send a message to start the conversation!
                </div>
              )
            )}

            {dmList.map((m) => (
              <div key={m.id} className="chat-message-row own-message">
                <div className="chat-message-bubble own">
                  <div className="chat-message-sender">
                    {m.sender} <span className="chat-message-time">{m.time}</span>
                  </div>
                  <div className="chat-message-text">{m.text}</div>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="room-input-container">
          <div className="room-input-bar">
            <button type="button" className="input-clip-btn" title="Attach file" disabled={isDmBlocked}>
              📎
            </button>
            <input
              type="text"
              id="liveChatMessageInput"
              className="input-main-field"
              placeholder={
                isDmBlocked
                  ? 'You cannot send messages to a blocked user.'
                  : `Send a private message to @${dmUser}...`
              }
              disabled={isDmBlocked}
              autoComplete="off"
              value={dmInput}
              onChange={(e) => setDmInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  sendDmMessage();
                }
              }}
            />
            <span className="input-hint-text">Press Enter to send</span>
            <button
              type="button"
              id="liveChatSendBtn"
              className="input-send-btn"
              title="Send message"
              disabled={isDmBlocked}
              onClick={sendDmMessage}
            >
              ➤
            </button>
          </div>
        </div>
      </>
    );
  }

  // ==================== 2. OVERVIEW OF ALL PRIVATE CHATS ====================
  if (isChatsView) {
    return (
      <>
        <div className="room-header-bar">
          <div className="room-header-left">
            <span
              className="room-category-pill"
              style={{
                backgroundColor: 'rgba(99, 102, 241, 0.15)',
                color: '#818cf8',
                borderColor: 'rgba(99, 102, 241, 0.3)',
              }}
            >
              DIRECT MESSAGES
            </span>
            <h1 className="room-main-title">Private Chats</h1>
            <p className="room-description">Overview of your private conversations with classmates.</p>
          </div>

          <div className="room-header-right">
            <Link to="/friends" className="btn-pill-action" title="Add or view friends">
              <span>👥</span>
              <span>Friends List</span>
            </Link>
          </div>
        </div>

        <div className="room-feed">
          <div className="room-welcome-hero">
            <div className="hero-icon-box" style={{ backgroundColor: '#2a3431', color: 'var(--primary-green)' }}>
              💬
            </div>
            <div className="hero-content">
              <span className="hero-tag">YOUR PRIVATE CONVERSATIONS</span>
              <h2 className="hero-title">Stay in touch with your classmates.</h2>
              <p className="hero-sub">
                Click a conversation below to continue chatting, ask questions, or share notes.
              </p>
            </div>
          </div>

          <div className="friends-count-title" style={{ marginTop: 10 }}>
            ACTIVE CHATS — {activeChats.length}
          </div>

          {activeChats.length > 0 ? (
            <div className="friends-list">
              {activeChats.map((chat) => {
                const avatarColor = AVATAR_COLORS[chat.username] ?? '#6366f1';
                const isOnline = chat.onlineStatus.toLowerCase() === 'online';
                return (
                  <div
                    key={chat.userId}
                    className="friend-row"
                    style={{
                      backgroundColor: 'var(--bg-card)',
                      marginBottom: 8,
                      borderRadius: 10,
                      padding: '14px 18px',
                    }}
                  >
                    <div className="friend-info-left" style={{ gap: 16 }}>
                      <div className="friend-avatar-wrap" style={{ width: 44, height: 44 }}>
                        <div
                          className="friend-avatar-circle"
                          style={{
                            backgroundColor: avatarColor,
                            width: 44,
                            height: 44,
                            fontSize: '1rem',
                          }}
                        >
                          {chat.username.charAt(0).toUpperCase()}
                        </div>
                        <span
                          className={`status-dot-indicator ${isOnline ? 'online' : 'offline'}`}
                          style={{ width: 12, height: 12 }}
                        />
                      </div>

                      <div className="friend-meta">
                        <div
                          className="friend-name"
                          style={{ fontSize: '1rem', display: 'flex', alignItems: 'center', gap: 8 }}
                        >
                          <span>{chat.username}</span>
                          <span style={{ fontSize: '0.75rem', fontWeight: 'normal', color: 'var(--text-muted)' }}>
                            {isOnline ? '• Online' : '• Offline'}
                          </span>
                        </div>
                        <div
                          className="friend-subtext"
                          style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', marginTop: 2 }}
                        >
                          {chat.lastMessage ? (
                            <span style={{ color: '#cbd5e1' }}>{chat.lastMessage}</span>
                          ) : (
                            <span style={{ color: 'var(--text-muted)', fontStyle: 'italic' }}>
                              No recent messages &bull; Click to start conversation
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="friend-actions-right">
                      {chat.lastMessageTime && (
                        <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginRight: 8 }}>
                          {chat.lastMessageTime}
                        </span>
                      )}
                      <Link
                        to={`/?dm=${encodeURIComponent(chat.username)}`}
                        className="btn-action-pill btn-action-add"
                        style={{ textDecoration: 'none', padding: '8px 16px' }}
                      >
                        <span>💬</span>
                        <span>Open chat</span>
                      </Link>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="friends-empty-box">
              <div style={{ fontSize: '2.2rem', marginBottom: 12 }}>💬</div>
              <div style={{ fontWeight: 600, fontSize: '1.05rem', color: 'var(--text-primary)', marginBottom: 6 }}>
                No private conversations yet
              </div>
              <div style={{ fontSize: '0.85rem' }}>
                Add friends in the friends list first to start a private conversation with them.
              </div>
            </div>
          )}
        </div>
      </>
    );
  }

  // ==================== 3. DEFAULT: SERVER / CHANNEL WORKSPACE ====================
  const serverGroups = scopedChannels.reduce<Record<number, { serverId: number; serverName: string; channels: ChannelItem[] }>>(
    (acc, ch) => {
      if (!acc[ch.serverId]) {
        acc[ch.serverId] = { serverId: ch.serverId, serverName: ch.serverName, channels: [] };
      }
      acc[ch.serverId].channels.push(ch);
      return acc;
    },
    {},
  );
  const groupedList = Object.values(serverGroups);

  return (
    <>
      <div className="room-header-bar">
        <div className="room-header-left">
          <span className="room-category-pill">TEXT CHANNEL</span>
          <h1 className="room-main-title">{activeServerDisplayName}</h1>
          <p className="room-description">
            {selectedChannel ? (
              <span>Messages in #{selectedChannel.name}</span>
            ) : queryServerName ? (
              <span>This study room does not have any channels yet.</span>
            ) : (
              <span>Select a study room to view its channels.</span>
            )}
          </p>
        </div>

        {(selectedServerId || selectedChannel) && (
          <div className="room-header-right">
            {canModerateChannel && selectedServerId && (
              <button
                type="button"
                id="btnOpenInviteModal"
                className="btn-pill-action"
                title="Create or manage invite links"
                onClick={() => setShowInviteModal(true)}
              >
                <span>🔗</span>
                <span>Invite</span>
              </button>
            )}
            {canManageServerMembers && selectedServerId && (
              <Link
                to={`/servers/${selectedServerId}/manage`}
                className="btn-pill-action"
                title="Manage server members"
              >
                <span>⚙</span>
                <span>Manage members</span>
              </Link>
            )}
            {selectedChannel && (
              <div className="live-pill">
                <span className="live-dot" />
                <span>Live chat</span>
              </div>
            )}
          </div>
        )}
      </div>

      <div className="chat-workspace">
        {selectedServerId ? (
          <nav className="channel-navigation" aria-label="Text channels">
            {scopedChannels.length === 0 ? (
              <section className="channel-server-group">
                <div className="channel-server-heading">
                  <span>{queryServerName || activeServerDisplayName}</span>
                  {canModerateChannel && (
                    <button
                      type="button"
                      className="channel-add-button"
                      title="Create channel"
                      aria-label="Create channel"
                      onClick={() => handleCreateChannel(selectedServerId)}
                    >
                      +
                    </button>
                  )}
                </div>
                <p className="empty-room-text" style={{ padding: '10px 12px' }}>
                  No channels yet
                </p>
              </section>
            ) : (
              groupedList.map((group) => (
                <section key={group.serverId} className="channel-server-group">
                  <div className="channel-server-heading">
                    <span>{group.serverName}</span>
                    {canModerateChannel && selectedServerId === group.serverId && (
                      <button
                        type="button"
                        className="channel-add-button"
                        title="Create channel"
                        aria-label="Create channel"
                        onClick={() => handleCreateChannel(group.serverId)}
                      >
                        +
                      </button>
                    )}
                  </div>
                  {group.channels.map((ch) => (
                    <div key={ch.id} className="channel-nav-item">
                      <Link
                        className={`channel-nav-link ${ch.id === selectedChannel?.id ? 'active' : ''}`}
                        to={`/?channelId=${ch.id}`}
                      >
                        <span className="channel-hash">#</span>
                        <span>{ch.name}</span>
                      </Link>
                      {canModerateChannel && ch.id === selectedChannel?.id && (
                        <>
                          <button
                            type="button"
                            className="channel-edit-button"
                            title="Edit channel"
                            aria-label="Edit channel"
                            onClick={() => handleEditChannel(ch)}
                          >
                            ✎
                          </button>
                          <button
                            type="button"
                            className="channel-delete-button"
                            title="Delete channel"
                            aria-label="Delete channel"
                            onClick={() => handleDeleteChannel(ch)}
                          >
                            ×
                          </button>
                        </>
                      )}
                    </div>
                  ))}
                </section>
              ))
            )}
          </nav>
        ) : (
          groupedList.length > 0 && (
            <nav className="channel-navigation" aria-label="Text channels">
              {groupedList.map((group) => (
                <section key={group.serverId} className="channel-server-group">
                  <div className="channel-server-heading">
                    <span>{group.serverName}</span>
                  </div>
                  {group.channels.map((ch) => (
                    <div key={ch.id} className="channel-nav-item">
                      <Link
                        className={`channel-nav-link ${ch.id === selectedChannel?.id ? 'active' : ''}`}
                        to={`/?channelId=${ch.id}`}
                      >
                        <span className="channel-hash">#</span>
                        <span>{ch.name}</span>
                      </Link>
                    </div>
                  ))}
                </section>
              ))}
            </nav>
          )
        )}

        <div className="chat-main-pane">
          {!selectedChannel ? (
            <div className="room-feed">
              <div className="room-welcome-hero">
                <div className="hero-icon-box">💬</div>
                <div className="hero-content">
                  <span className="hero-tag">STUDYROOM</span>
                  {queryServerName ? (
                    <>
                      <h2 className="hero-title">This study room does not have any channels yet</h2>
                      <p className="hero-sub">
                        This study room will remain available. Channels from other study rooms will not be
                        displayed.
                      </p>
                    </>
                  ) : (
                    <>
                      <h2 className="hero-title">No study room selected</h2>
                      <p className="hero-sub">
                        Select a study room on the left or create a new study room.
                      </p>
                      <Link
                        to="/servers/create"
                        className="studycord-btn-primary"
                        style={{
                          display: 'inline-block',
                          width: 'fit-content',
                          marginTop: 14,
                          textDecoration: 'none',
                        }}
                      >
                        Create study room
                      </Link>
                    </>
                  )}
                </div>
              </div>
            </div>
          ) : (
            <>
              <div className="room-feed message-feed" id="chatFeedContainer" ref={chatFeedRef}>
                <div className="room-welcome-hero">
                  <div className="hero-icon-box">💬</div>
                  <div className="hero-content">
                    <span className="hero-tag">#{selectedChannel.name}</span>
                    <h2 className="hero-title">Welcome to #{selectedChannel.name}</h2>
                    <p className="hero-sub">
                      Share questions, progress, and ideas with other members of this server.
                    </p>
                  </div>
                </div>

                <div className="date-divider">
                  <span className="date-divider-text">Messages</span>
                </div>

                <div
                  id="messagesList"
                  className="messages-list"
                  style={{ display: 'flex', flexDirection: 'column', gap: 3 }}
                >
                  {messages.length === 0 ? (
                    <div className="empty-room-text" id="emptyNotice">
                      There are no messages yet. Start the conversation!
                    </div>
                  ) : (
                    messages.map((message, idx) => {
                      const prev = idx > 0 ? messages[idx - 1] : null;
                      const sameSender = prev && prev.userId === message.userId;
                      const closeInTime =
                        prev &&
                        new Date(message.sentAt).getTime() - new Date(prev.sentAt).getTime() <=
                          5 * 60 * 1000;
                      const isGrouped = Boolean(sameSender && closeInTime);
                      const isMenuOpen = openMenuMessageId === message.id;

                      return (
                        <article
                          key={message.id}
                          className={`chat-message-row ${message.isOwnMessage ? 'own-message' : ''} ${
                            isGrouped ? 'message-grouped' : ''
                          }`}
                        >
                          <div className={`chat-message-bubble ${message.isOwnMessage ? 'own' : ''}`}>
                            <div className="chat-message-sender">
                              {message.username}{' '}
                              <time className="chat-message-time" dateTime={message.sentAt}>
                                {new Date(message.sentAt).toLocaleTimeString([], {
                                  hour: '2-digit',
                                  minute: '2-digit',
                                })}
                              </time>
                            </div>
                            <div className="chat-message-text">
                              {message.content}
                              {message.editedAt && (
                                <span className="message-edited-inline">(edited)</span>
                              )}
                            </div>
                            {message.attachments?.length > 0 && (
                              <div className="message-attachments">
                                {message.attachments.map((attachment) => (
                                  <button key={attachment.id} type="button" className="message-attachment" onClick={() => void handleDownloadAttachment(attachment.id, attachment.fileName)}>
                                    <span>📎 {attachment.fileName}</span>
                                    <small>{(attachment.fileSize / 1024 / 1024).toFixed(2)} MB · Download</small>
                                  </button>
                                ))}
                              </div>
                            )}
                          </div>

                          {message.canManage && (
                            <div className="message-actions">
                              <button
                                type="button"
                                className="message-menu-trigger"
                                aria-label="Message options"
                                aria-expanded={isMenuOpen}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  if (isMenuOpen) {
                                    setOpenMenuMessageId(null);
                                    return;
                                  }
                                  const feedRect = chatFeedRef.current?.getBoundingClientRect();
                                  const btnRect = e.currentTarget.getBoundingClientRect();
                                  if (feedRect && feedRect.bottom - btnRect.bottom < 110) {
                                    setMenuOpensUp(true);
                                  } else {
                                    setMenuOpensUp(false);
                                  }
                                  setOpenMenuMessageId(message.id);
                                }}
                              >
                                &middot;&middot;&middot;
                              </button>
                              <div
                                className={`message-menu ${menuOpensUp ? 'opens-up' : ''}`}
                                hidden={!isMenuOpen}
                              >
                                <button type="button" onClick={() => handleEditMessage(message)}>
                                  Edit message
                                </button>
                                <button
                                  type="button"
                                  className="danger"
                                  onClick={() => handleDeleteMessage(message)}
                                >
                                  Delete message
                                </button>
                              </div>
                            </div>
                          )}
                        </article>
                      );
                    })
                  )}
                </div>
              </div>

              <form
                onSubmit={handleSendMessage}
                className="room-input-container"
                id="messageForm"
              >
                <div className="room-input-bar message-input-bar">
                  {/* Lets users choose files from their device. */}
                  <input ref={messageFileInputRef} className="message-file-input" type="file" multiple accept=".png,.jpg,.jpeg,.gif,.webp,.pdf,.txt,.csv,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.zip" onChange={handleSelectMessageFiles} aria-label="Select files to attach" />
                  <button type="button" className="message-attach-button" onClick={() => messageFileInputRef.current?.click()} title="Add files" aria-label="Add files">＋</button>
                  <textarea
                    id="messageInput"
                    ref={messageTextareaRef}
                    className="input-main-field message-textarea"
                    rows={1}
                    maxLength={2000}
                    placeholder={`Message #${selectedChannel.name}`}
                    autoComplete="off"
                    value={messageInput}
                    onChange={(e) => {
                      setMessageInput(e.target.value);
                      e.target.style.height = 'auto';
                      e.target.style.height = `${Math.min(e.target.scrollHeight, 180)}px`;
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && !e.shiftKey) {
                        e.preventDefault();
                        void handleSendMessage();
                      }
                    }}
                  />
                  <span className="input-hint-text">Press enter to send a message</span>
                  <button
                    type="submit"
                    className="input-send-btn"
                    id="sendMessageButton"
                    title="Send message"
                    disabled={sendingMessage}
                  >
                    ➤
                  </button>
                </div>
                {selectedFiles.length > 0 && (
                  <div className="selected-message-files">
                    {selectedFiles.map((file, index) => (
                      <div className="selected-message-file" key={`${file.name}-${file.size}-${index}`}>
                        <span>{file.name}</span>
                        <button type="button" onClick={() => handleRemoveMessageFile(index)} aria-label={`Remove ${file.name}`}>×</button>
                      </div>
                    ))}
                  </div>
                )}
                <p id="messageError" className="message-error" role="alert">
                  {chatError}
                </p>
              </form>
            </>
          )}
        </div>
      </div>

      {/* Reusable Channel & Message Action Modal */}
      {actionModal && (
        <div
          id="chatActionModal"
          className="chat-modal-backdrop"
          onClick={(e) => {
            if (e.target === e.currentTarget) setActionModal(null);
          }}
        >
          <section className="chat-modal" role="dialog" aria-modal="true">
            <h2>{actionModal.title}</h2>
            <p>{actionModal.description}</p>
            {actionModal.hasInput && (
              <textarea
                rows={actionModal.multiline ? 5 : 1}
                maxLength={2000}
                autoFocus
                value={modalValue}
                onChange={(e) => setModalValue(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    const fn = actionModal.onConfirm;
                    const val = modalValue;
                    setActionModal(null);
                    void fn(val);
                  } else if (e.key === 'Escape') {
                    setActionModal(null);
                  }
                }}
              />
            )}
            <div className="chat-modal-actions">
              <button
                type="button"
                className="chat-modal-cancel"
                onClick={() => setActionModal(null)}
              >
                Cancel
              </button>
              <button
                type="button"
                className={`chat-modal-confirm ${actionModal.danger ? 'danger' : ''}`}
                onClick={async () => {
                  const fn = actionModal.onConfirm;
                  const val = modalValue;
                  setActionModal(null);
                  try {
                    await fn(val);
                  } catch (err) {
                    setChatError(err instanceof ApiError ? err.message : 'Action failed.');
                  }
                }}
              >
                {actionModal.confirmText}
              </button>
            </div>
          </section>
        </div>
      )}

      {/* Server Invite Links Modal */}
      {showInviteModal && selectedServerId && (
        <div
          id="inviteLinksModal"
          className="modal-overlay"
          style={{ display: 'flex', padding: 16 }}
          onClick={() => setShowInviteModal(false)}
        >
          <div
            style={{ width: '100%', maxWidth: 680, maxHeight: '90vh', overflowY: 'auto' }}
            onClick={(e) => e.stopPropagation()}
          >
            <ServerInvitesSection
              serverId={selectedServerId}
              serverName={activeServerDisplayName}
            />
            <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 10 }}>
              <button
                type="button"
                className="btn-back-home"
                onClick={() => setShowInviteModal(false)}
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
