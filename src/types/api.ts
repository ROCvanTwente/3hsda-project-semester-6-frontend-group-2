export interface AuthUser {
  userId: number;
  username: string;
  email: string;
  role: string;
  avatarUrl?: string | null;
  availabilityStatus: string;
  customStatus?: string | null;
}

export interface AuthResponse {
  token: string;
  expiresAtUtc: string;
  user: AuthUser;
}

export interface ForgotPasswordResponse {
  message: string;
  devInbox?: {
    recipient: string;
    subject: string;
    token: string;
    expiresAtUtc: string;
  };
}

export interface UserProfile {
  userId: number;
  username: string;
  email: string;
  role: string;
  avatarUrl?: string | null;
  customStatus?: string | null;
  availabilityStatus: string;
  bio?: string | null;
  studySubject?: string | null;
  createdAt: string;
  token?: string | null;
  expiresAtUtc?: string | null;
}

export interface FriendItem {
  friendshipId: number;
  userId: number;
  username: string;
  email: string;
  avatarUrl?: string | null;
  friendshipStatus: string;
  isIncoming: boolean;
  onlineStatus: string;
  activity: string;
  createdAt: string;
}

export interface UserSearchResult {
  userId: number;
  username: string;
  email: string;
  avatarUrl?: string | null;
  relationStatus: string;
  friendshipId: number;
}

export interface ServerSummary {
  id: number;
  name: string;
  description?: string | null;
  ownerId: number;
  createdAt: string;
  currentUserRole?: string | null;
  canManageRoles?: boolean;
  canManageChannels?: boolean;
  canManageInvites?: boolean;
  canKickMembers?: boolean;
  channelsCount: number;
  membersCount: number;
}

export interface CustomRoleBadge {
  id: number;
  name: string;
  color: string;
}

export interface ServerMember {
  userId: number;
  username: string;
  role: string;
  joinedAt: string;
  customRoles?: CustomRoleBadge[];
}

export interface ServerMembersResponse {
  serverId: number;
  currentUserRole: string;
  canRemoveMembers: boolean;
  canAssignAdmin: boolean;
  canManageRoles?: boolean;
  canManageInvites?: boolean;
  canManageChannels?: boolean;
  members: ServerMember[];
}

export interface ChannelItem {
  id: number;
  name: string;
  type: string;
  serverId: number;
  serverName: string;
  currentUserId: number;
  canModerate: boolean;
  canManageChannels?: boolean;
  canManageInvites?: boolean;
}

export interface ChatMessage {
  id: number;
  channelId: number;
  userId: number;
  username: string;
  content: string;
  sentAt: string;
  editedAt?: string | null;
  isOwnMessage: boolean;
  canManage: boolean;
}

export interface AdminStats {
  totalUsers: number;
  adminCount: number;
  lockedUsersCount: number;
  onlineUsersCount: number;
  totalServers: number;
  totalChannels: number;
  totalMessages: number;
  totalFriendships: number;
}

export interface AdminUser {
  userId: number;
  username: string;
  email: string;
  role: string;
  availabilityStatus: string;
  studySubject?: string | null;
  createdAt: string;
  lastLoginAt?: string | null;
  failedLoginAttempts: number;
  lockoutEndUtc?: string | null;
  isLocked: boolean;
}

export interface AdminServer {
  serverId: number;
  name: string;
  description?: string | null;
  ownerUsername: string;
  membersCount: number;
  channelsCount: number;
  createdAt: string;
}

export interface AdminOverview {
  stats: AdminStats;
  users: AdminUser[];
  servers: AdminServer[];
}

export interface ServerInviteItem {
  id: number;
  serverId: number;
  code: string;
  createdByUsername: string;
  createdAt: string;
  expiresAtUtc?: string | null;
  maxUses?: number | null;
  usesCount: number;
  isRevoked: boolean;
  isValid: boolean;
  statusLabel: string;
}

export interface InvitePreviewDto {
  code: string;
  serverId: number;
  serverName: string;
  serverDescription?: string | null;
  membersCount: number;
  expiresAtUtc?: string | null;
  maxUses?: number | null;
  usesCount: number;
  isValid: boolean;
  statusLabel: string;
  invalidReason?: string | null;
  isAlreadyMember: boolean;
}

export interface JoinServerResponse {
  alreadyMember: boolean;
  serverId: number;
  serverName: string;
  message: string;
}

export interface ServerRoleItem {
  id: number;
  serverId: number;
  name: string;
  color: string;
  canManageRoles: boolean;
  canManageChannels: boolean;
  canManageInvites: boolean;
  canKickMembers: boolean;
  memberCount: number;
  createdAt: string;
}

export interface ServerRolesResponse {
  serverId: number;
  canManageRoles: boolean;
  roles: ServerRoleItem[];
}

export interface UpsertServerRolePayload {
  name: string;
  color: string;
  canManageRoles: boolean;
  canManageChannels: boolean;
  canManageInvites: boolean;
  canKickMembers: boolean;
}
