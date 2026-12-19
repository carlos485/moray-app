const USER_ID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const OFFLINE_STATUS = 0;
const SERVER_ERROR_STATUS = 500;
const RETRYABLE_ERROR_NAMES = new Set(['AuthRetryableFetchError']);

export const AUTH_CALLBACK_URL = 'moray://auth/callback';
const AUTH_CALLBACK_PROTOCOL = 'moray:';
const AUTH_CALLBACK_HOST = 'auth';
const AUTH_CALLBACK_PATH = '/callback';

export interface StoredSession {
  userId: string;
  email: string;
}

export interface SessionTokens {
  accessToken: string;
  refreshToken: string;
}

export interface AuthFailure {
  name?: string;
  status?: number;
}

export type RefreshOutcome = 'refreshed' | 'unreachable' | 'rejected';

export type StartupDecision =
  | { mode: 'signed-out' }
  | { mode: 'online'; session: StoredSession }
  | { mode: 'offline'; session: StoredSession }
  | { mode: 'reauthenticate'; session: StoredSession };

export type AuthCallback =
  { kind: 'code'; code: string } | { kind: 'error'; message: string } | { kind: 'ignored' };

/** Reads who owns a persisted Supabase session without validating its tokens: an expired
 * token still identifies the user whose local data must open offline. */
export function parseStoredSession(raw: string | null): StoredSession | null {
  if (!raw) return null;
  try {
    const user = (JSON.parse(raw) as { user?: { id?: unknown; email?: unknown } }).user;
    if (typeof user?.id !== 'string' || !USER_ID_PATTERN.test(user.id)) return null;
    return { userId: user.id, email: typeof user.email === 'string' ? user.email : '' };
  } catch {
    return null;
  }
}

/** The tokens of a persisted session, needed to revoke it on the server later. */
export function parseSessionTokens(raw: string | null): SessionTokens | null {
  if (!raw) return null;
  try {
    const stored = JSON.parse(raw) as { access_token?: unknown; refresh_token?: unknown };
    if (typeof stored.access_token !== 'string' || typeof stored.refresh_token !== 'string') {
      return null;
    }
    return { accessToken: stored.access_token, refreshToken: stored.refresh_token };
  } catch {
    return null;
  }
}

/** One SQLite file per user; the id is validated so it can never escape the data folder. */
export function userDatabaseFileName(userId: string): string {
  if (!USER_ID_PATTERN.test(userId)) {
    throw new Error(`Invalid user id for database file name: ${userId}`);
  }
  return `moray-${userId.toLowerCase()}.db`;
}

/** Separates "the network is down" (keep working offline) from "the server said no"
 * (the refresh token is no longer valid, sign in again). */
export function classifyRefreshFailure(failure: AuthFailure): Exclude<RefreshOutcome, 'refreshed'> {
  const { name, status } = failure;
  const unreachable =
    (name !== undefined && RETRYABLE_ERROR_NAMES.has(name)) ||
    status === OFFLINE_STATUS ||
    (status !== undefined && status >= SERVER_ERROR_STATUS);
  return unreachable ? 'unreachable' : 'rejected';
}

export function decideStartup(
  stored: StoredSession | null,
  refresh: RefreshOutcome | null,
): StartupDecision {
  if (!stored) return { mode: 'signed-out' };
  if (refresh === 'unreachable') return { mode: 'offline', session: stored };
  if (refresh === 'rejected') return { mode: 'reauthenticate', session: stored };
  return { mode: 'online', session: stored };
}

function describeCallbackError(params: URLSearchParams): string | null {
  const description = params.get('error_description') ?? params.get('error');
  return description ? description.replace(/\+/g, ' ') : null;
}

/** Interprets a `moray://auth/callback` deep link. Supabase puts the PKCE `code` in the query
 * string and, on failures, the error in either the query or the hash fragment. */
export function parseAuthCallback(rawUrl: string): AuthCallback {
  let url: URL;
  try {
    url = new URL(rawUrl);
  } catch {
    return { kind: 'ignored' };
  }
  const isCallback =
    url.protocol === AUTH_CALLBACK_PROTOCOL &&
    url.hostname === AUTH_CALLBACK_HOST &&
    url.pathname === AUTH_CALLBACK_PATH;
  if (!isCallback) return { kind: 'ignored' };

  const fragment = new URLSearchParams(url.hash.replace(/^#/, ''));
  const message = describeCallbackError(url.searchParams) ?? describeCallbackError(fragment);
  if (message) return { kind: 'error', message };

  const code = url.searchParams.get('code');
  return code ? { kind: 'code', code } : { kind: 'ignored' };
}
