import type { AuthResponse, AuthUser } from '../types/api';

const STORAGE_KEY = 'studycord_auth_session';
const RAW_API_BASE = (import.meta.env.VITE_API_URL as string | undefined)?.trim() ?? '';
export const API_BASE_URL = RAW_API_BASE.replace(/\/+$/, '');

export interface StoredSession {
  token: string;
  expiresAtUtc: string;
  rememberMe: boolean;
  user: AuthUser;
}

let unauthorizedHandler: (() => void) | null = null;

export function registerUnauthorizedHandler(handler: () => void): void {
  unauthorizedHandler = handler;
}

export function loadStoredSession(): StoredSession | null {
  const raw = localStorage.getItem(STORAGE_KEY) ?? sessionStorage.getItem(STORAGE_KEY);
  if (!raw) return null;

  try {
    const parsed = JSON.parse(raw) as StoredSession;
    if (!parsed?.token || !parsed?.expiresAtUtc || !parsed?.user) {
      clearStoredSession();
      return null;
    }
    const expiresAt = Date.parse(parsed.expiresAtUtc);
    if (Number.isNaN(expiresAt) || expiresAt <= Date.now()) {
      clearStoredSession();
      return null;
    }
    return parsed;
  } catch {
    clearStoredSession();
    return null;
  }
}

export function saveStoredSession(auth: AuthResponse, rememberMe: boolean): StoredSession {
  const session: StoredSession = {
    token: auth.token,
    expiresAtUtc: auth.expiresAtUtc,
    rememberMe,
    user: auth.user,
  };
  clearStoredSession();
  const targetStorage = rememberMe ? localStorage : sessionStorage;
  targetStorage.setItem(STORAGE_KEY, JSON.stringify(session));
  return session;
}

export function updateStoredSessionUser(updater: (prev: StoredSession) => StoredSession): StoredSession | null {
  const current = loadStoredSession();
  if (!current) return null;
  const updated = updater(current);
  const targetStorage = updated.rememberMe ? localStorage : sessionStorage;
  targetStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
  return updated;
}

export function clearStoredSession(): void {
  localStorage.removeItem(STORAGE_KEY);
  sessionStorage.removeItem(STORAGE_KEY);
}

export function buildApiUrl(path: string): string {
  const normalized = path.startsWith('/') ? path : `/${path}`;
  return API_BASE_URL ? `${API_BASE_URL}${normalized}` : normalized;
}

export function resolveMediaUrl(relativeOrAbsolute?: string | null): string | null {
  if (!relativeOrAbsolute) return null;
  if (/^https?:\/\//i.test(relativeOrAbsolute)) return relativeOrAbsolute;
  const normalized = relativeOrAbsolute.startsWith('/') ? relativeOrAbsolute : `/${relativeOrAbsolute}`;
  return API_BASE_URL ? `${API_BASE_URL}${normalized}` : normalized;
}

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

async function parseErrorMessage(response: Response): Promise<string> {
  try {
    const data = await response.json();
    if (typeof data?.message === 'string' && data.message.trim()) {
      return data.message;
    }
    if (data?.errors && typeof data.errors === 'object') {
      const firstList = Object.values(data.errors).find(
        (val): val is string[] => Array.isArray(val) && val.length > 0,
      );
      if (firstList?.[0]) return firstList[0];
    }
    if (typeof data?.title === 'string' && data.title.trim()) {
      return data.title;
    }
  } catch {
    // non-JSON response body
  }
  return `Request failed (${response.status}).`;
}

export async function apiRequest<T>(
  path: string,
  options: RequestInit & { skipAuth?: boolean } = {},
): Promise<T> {
  const { skipAuth = false, headers, body, ...rest } = options;
  const session = loadStoredSession();
  const requestHeaders = new Headers(headers);

  if (!(body instanceof FormData) && !requestHeaders.has('Content-Type')) {
    requestHeaders.set('Content-Type', 'application/json');
  }

  if (!skipAuth && session?.token) {
    requestHeaders.set('Authorization', `Bearer ${session.token}`);
  }

  const response = await fetch(buildApiUrl(path), {
    ...rest,
    body,
    headers: requestHeaders,
    credentials: 'include',
  });

  if (response.status === 401 && !skipAuth) {
    clearStoredSession();
    unauthorizedHandler?.();
  }

  if (!response.ok) {
    const message = await parseErrorMessage(response);
    throw new ApiError(message, response.status);
  }

  if (response.status === 204) {
    return undefined as T;
  }

  const text = await response.text();
  return (text ? JSON.parse(text) : undefined) as T;
}

export function getStatusColor(status?: string | null): string {
  switch ((status ?? '').toLowerCase()) {
    case 'online':
      return '#22c55e';
    case 'away':
    case 'afwezig':
      return '#f59e0b';
    case 'do not disturb':
    case 'dnd':
    case 'niet storen':
      return '#ef4444';
    case 'invisible':
    case 'onzichtbaar':
      return '#6b7280';
    default:
      return '#22c55e';
  }
}

export function getStatusLabel(status?: string | null): string {
  switch ((status ?? '').toLowerCase()) {
    case 'away':
    case 'afwezig':
      return 'Away';
    case 'do not disturb':
    case 'dnd':
    case 'niet storen':
      return 'Do Not Disturb';
    case 'invisible':
    case 'onzichtbaar':
      return 'Invisible (appears Offline)';
    default:
      return 'Online';
  }
}

export function formatUtcDate(value?: string | null, withTime = false): string {
  if (!value) return 'Never';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return 'Never';
  return date.toLocaleString('en-US', {
    month: 'short',
    day: '2-digit',
    year: 'numeric',
    ...(withTime ? { hour: '2-digit', minute: '2-digit', hour12: false } : {}),
  });
}
