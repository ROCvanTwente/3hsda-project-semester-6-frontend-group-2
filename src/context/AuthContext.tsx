import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import type { AuthResponse, AuthUser, UserProfile } from '../types/api';
import {
  apiRequest,
  clearStoredSession,
  loadStoredSession,
  registerUnauthorizedHandler,
  saveStoredSession,
  type StoredSession,
  updateStoredSessionUser,
} from '../services/apiClient';

interface RegisterPayload {
  username: string;
  email: string;
  studySubject?: string;
  password: string;
  confirmPassword: string;
}

interface AuthContextValue {
  user: AuthUser | null;
  token: string | null;
  isAuthenticated: boolean;
  isAdmin: boolean;
  login: (identifier: string, password: string, rememberMe: boolean) => Promise<AuthUser>;
  register: (payload: RegisterPayload) => Promise<AuthUser>;
  logout: () => void;
  refreshProfile: () => Promise<UserProfile | null>;
  applyProfileUpdate: (profile: UserProfile) => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [session, setSession] = useState<StoredSession | null>(() => loadStoredSession());

  const logout = useCallback(() => {
    clearStoredSession();
    setSession(null);
  }, []);

  useEffect(() => {
    registerUnauthorizedHandler(() => {
      setSession(null);
    });
  }, []);

  const refreshProfile = useCallback(async (): Promise<UserProfile | null> => {
    const active = loadStoredSession();
    if (!active) return null;

    try {
      const profile = await apiRequest<UserProfile>('/api/profile');
      const updated = updateStoredSessionUser((prev) => ({
        ...prev,
        user: {
          userId: profile.userId,
          username: profile.username,
          email: profile.email,
          role: profile.role,
          avatarUrl: profile.avatarUrl,
          availabilityStatus: profile.availabilityStatus,
          customStatus: profile.customStatus,
        },
      }));
      if (updated) {
        setSession(updated);
      }
      return profile;
    } catch {
      return null;
    }
  }, []);

  useEffect(() => {
    if (session?.token) {
      void refreshProfile();
    }
  }, [session?.token, refreshProfile]);

  const login = useCallback(
    async (identifier: string, password: string, rememberMe: boolean): Promise<AuthUser> => {
      const auth = await apiRequest<AuthResponse>('/api/auth/login', {
        method: 'POST',
        skipAuth: true,
        body: JSON.stringify({
          identifier: identifier.trim(),
          password,
          rememberMe,
        }),
      });
      const stored = saveStoredSession(auth, rememberMe);
      setSession(stored);
      return stored.user;
    },
    [],
  );

  const register = useCallback(async (payload: RegisterPayload): Promise<AuthUser> => {
    const auth = await apiRequest<AuthResponse>('/api/auth/register', {
      method: 'POST',
      skipAuth: true,
      body: JSON.stringify({
        username: payload.username.trim(),
        email: payload.email.trim(),
        studySubject: payload.studySubject?.trim() || null,
        password: payload.password,
        confirmPassword: payload.confirmPassword,
      }),
    });
    const stored = saveStoredSession(auth, false);
    setSession(stored);
    return stored.user;
  }, []);

  const applyProfileUpdate = useCallback((profile: UserProfile) => {
    const updated = updateStoredSessionUser((prev) => ({
      ...prev,
      token: profile.token || prev.token,
      expiresAtUtc: profile.expiresAtUtc || prev.expiresAtUtc,
      user: {
        userId: profile.userId,
        username: profile.username,
        email: profile.email,
        role: profile.role,
        avatarUrl: profile.avatarUrl,
        availabilityStatus: profile.availabilityStatus,
        customStatus: profile.customStatus,
      },
    }));
    if (updated) {
      setSession(updated);
    }
  }, []);

  const value: AuthContextValue = {
    user: session?.user ?? null,
    token: session?.token ?? null,
    isAuthenticated: Boolean(session?.token),
    isAdmin: (session?.user.role ?? '').toLowerCase() === 'admin',
    login,
    register,
    logout,
    refreshProfile,
    applyProfileUpdate,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside an AuthProvider.');
  }
  return ctx;
}
