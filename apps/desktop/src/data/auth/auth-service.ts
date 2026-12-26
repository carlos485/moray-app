import {
  toAuthErrorCode,
  type AuthErrorCode,
  type AuthErrorSource,
} from '../../core/session/auth-error';
import {
  AUTH_CALLBACK_URL,
  classifyRefreshFailure,
  decideStartup,
  parseAuthCallback,
  parseSessionTokens,
  parseStoredSession,
  type RefreshOutcome,
  type SessionTokens,
  type StartupDecision,
  type StoredSession,
} from '../../core/session/session';

export const SESSION_STORAGE_KEY = 'moray.session';
export const PENDING_LOGOUT_KEY = 'moray.pending-logout';

export type OAuthProvider = 'google' | 'github';
export type SignUpStatus = 'confirmation-sent' | 'signed-in';
export type AuthEvent =
  | { type: 'signed-in'; session: StoredSession }
  | { type: 'signed-out' }
  | { type: 'token-refreshed' }
  | { type: 'password-recovery' };

export type AuthResult<Value = void> =
  { ok: true; value: Value } | { ok: false; code: AuthErrorCode; message: string };

interface AuthSession {
  user: { id: string; email?: string };
}

interface AuthResponse<Data> {
  data: Data;
  error: (AuthErrorSource & { message: string }) | null;
}

/** The slice of supabase-js `auth` this app uses, so tests can substitute a fake. */
export interface AuthApi {
  getSession(): Promise<AuthResponse<{ session: AuthSession | null }>>;
  signUp(credentials: {
    email: string;
    password: string;
    options: { emailRedirectTo: string; data: { full_name: string } };
  }): Promise<
    AuthResponse<{ session: AuthSession | null; user: { identities?: unknown[] } | null }>
  >;
  signInWithPassword(credentials: {
    email: string;
    password: string;
  }): Promise<AuthResponse<unknown>>;
  signInWithOAuth(credentials: {
    provider: OAuthProvider;
    options: { redirectTo: string; skipBrowserRedirect: boolean };
  }): Promise<AuthResponse<{ url: string | null }>>;
  resetPasswordForEmail(
    email: string,
    options: { redirectTo: string },
  ): Promise<AuthResponse<unknown>>;
  exchangeCodeForSession(code: string): Promise<AuthResponse<unknown>>;
  updateUser(attributes: { password: string }): Promise<AuthResponse<unknown>>;
  signOut(options: {
    scope: 'local' | 'global';
  }): Promise<{ error: (AuthErrorSource & { message: string }) | null }>;
  onAuthStateChange(callback: (event: string, session: AuthSession | null) => void): {
    data: { subscription: { unsubscribe(): void } };
  };
}

export type RevocationOutcome = 'revoked' | 'unreachable' | 'invalid';

/** Where tokens wait to be revoked after signing out without a connection. */
export interface PendingLogoutStorage {
  read: () => Promise<string | null>;
  write: (value: string) => Promise<void>;
  clear: () => Promise<void>;
}

export interface AuthServiceDependencies {
  auth: AuthApi;
  readStoredSession: () => Promise<string | null>;
  pendingLogout: PendingLogoutStorage;
  /** Signs the tokens out on the server (global scope) using a throwaway client. */
  revokeTokens: (tokens: SessionTokens) => Promise<RevocationOutcome>;
  openExternalUrl: (url: string) => Promise<void>;
}

export interface AuthService {
  restore(): Promise<StartupDecision>;
  signUp(email: string, password: string, name: string): Promise<AuthResult<SignUpStatus>>;
  signIn(email: string, password: string): Promise<AuthResult>;
  signInWithOAuth(provider: OAuthProvider): Promise<AuthResult>;
  requestPasswordReset(email: string): Promise<AuthResult>;
  updatePassword(password: string): Promise<AuthResult>;
  handleCallback(url: string): Promise<AuthResult | null>;
  signOut(): Promise<AuthResult>;
  subscribe(listener: (event: AuthEvent) => void): () => void;
}

const SUCCESS: AuthResult = { ok: true, value: undefined };

function failure(error: AuthErrorSource & { message: string }): AuthResult<never> {
  return { ok: false, code: toAuthErrorCode(error), message: error.message };
}

function toStoredSession(session: AuthSession): StoredSession {
  return { userId: session.user.id, email: session.user.email ?? '' };
}

export function createAuthService(dependencies: AuthServiceDependencies): AuthService {
  const { auth, readStoredSession, pendingLogout, revokeTokens, openExternalUrl } = dependencies;

  async function refreshOutcome(): Promise<RefreshOutcome> {
    const { data, error } = await auth.getSession();
    if (data.session) return 'refreshed';
    return error ? classifyRefreshFailure(error) : 'rejected';
  }

  /** A sign-out made offline only cleared this device: finish it on the server once reachable. */
  async function completePendingLogout() {
    const tokens = parseSessionTokens(await pendingLogout.read());
    if (tokens && (await revokeTokens(tokens)) === 'unreachable') return;
    await pendingLogout.clear();
  }

  async function signOutEverywhere() {
    const tokens = parseSessionTokens(await readStoredSession());
    const { error } = await auth.signOut({ scope: 'global' });
    if (!error) return null;
    if (classifyRefreshFailure(error) !== 'unreachable') return error;
    // Same shape as a stored session, so one parser reads both.
    if (tokens) {
      await pendingLogout.write(
        JSON.stringify({ access_token: tokens.accessToken, refresh_token: tokens.refreshToken }),
      );
    }
    return (await auth.signOut({ scope: 'local' })).error;
  }

  return {
    async restore() {
      await completePendingLogout().catch((error: unknown) =>
        console.error('Could not finish the pending sign out', error),
      );
      const stored = parseStoredSession(await readStoredSession());
      return decideStartup(stored, stored ? await refreshOutcome() : null);
    },

    async signUp(email, password, name) {
      const { data, error } = await auth.signUp({
        email,
        password,
        // `profiles.display_name` is filled from `full_name` by the signup trigger.
        options: { emailRedirectTo: AUTH_CALLBACK_URL, data: { full_name: name } },
      });
      if (error) return failure(error);
      // Supabase hides existing accounts by returning a user with no identities.
      if (data.user?.identities?.length === 0) {
        return { ok: false, code: 'already-registered', message: 'User already registered' };
      }
      return { ok: true, value: data.session ? 'signed-in' : 'confirmation-sent' };
    },

    async signIn(email, password) {
      const { error } = await auth.signInWithPassword({ email, password });
      return error ? failure(error) : SUCCESS;
    },

    async signInWithOAuth(provider) {
      const { data, error } = await auth.signInWithOAuth({
        provider,
        options: { redirectTo: AUTH_CALLBACK_URL, skipBrowserRedirect: true },
      });
      if (error) return failure(error);
      if (!data.url) return { ok: false, code: 'unknown', message: 'Missing OAuth URL' };
      await openExternalUrl(data.url);
      return SUCCESS;
    },

    async requestPasswordReset(email) {
      const { error } = await auth.resetPasswordForEmail(email, { redirectTo: AUTH_CALLBACK_URL });
      return error ? failure(error) : SUCCESS;
    },

    async updatePassword(password) {
      const { error } = await auth.updateUser({ password });
      return error ? failure(error) : SUCCESS;
    },

    async handleCallback(url) {
      const callback = parseAuthCallback(url);
      if (callback.kind === 'ignored') return null;
      if (callback.kind === 'error') {
        return { ok: false, code: 'unknown', message: callback.message };
      }
      const { error } = await auth.exchangeCodeForSession(callback.code);
      return error ? failure(error) : SUCCESS;
    },

    async signOut() {
      const error = await signOutEverywhere();
      return error ? failure(error) : SUCCESS;
    },

    subscribe(listener) {
      const { data } = auth.onAuthStateChange((event, session) => {
        if (event === 'PASSWORD_RECOVERY') listener({ type: 'password-recovery' });
        else if (event === 'SIGNED_OUT') listener({ type: 'signed-out' });
        else if (event === 'TOKEN_REFRESHED') listener({ type: 'token-refreshed' });
        else if (event === 'SIGNED_IN' && session) {
          listener({ type: 'signed-in', session: toStoredSession(session) });
        }
      });
      return () => data.subscription.unsubscribe();
    },
  };
}
