import { createClient } from '@supabase/supabase-js';
import { openUrl } from '@tauri-apps/plugin-opener';
import { classifyRefreshFailure, type SessionTokens } from '../../core/session/session';
import {
  createAuthService,
  PENDING_LOGOUT_KEY,
  SESSION_STORAGE_KEY,
  type AuthService,
  type RevocationOutcome,
} from './auth-service';
import { keychainStorage } from './keychain-storage';
import { getSupabaseClient } from './supabase-client';

function outcomeOf(error: { name?: string; status?: number }): RevocationOutcome {
  return classifyRefreshFailure(error) === 'unreachable' ? 'unreachable' : 'invalid';
}

/** Uses its own client with no storage, so the tokens being revoked never touch the live session. */
async function revokeTokens(tokens: SessionTokens): Promise<RevocationOutcome> {
  const client = createClient(
    import.meta.env.VITE_SUPABASE_URL,
    import.meta.env.VITE_SUPABASE_ANON_KEY,
    { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } },
  );
  const session = await client.auth.setSession({
    access_token: tokens.accessToken,
    refresh_token: tokens.refreshToken,
  });
  if (session.error) return outcomeOf(session.error);
  const { error } = await client.auth.signOut({ scope: 'global' });
  return error ? outcomeOf(error) : 'revoked';
}

export function createTauriAuthService(): AuthService {
  return createAuthService({
    auth: getSupabaseClient().auth,
    readStoredSession: () => keychainStorage.getItem(SESSION_STORAGE_KEY),
    pendingLogout: {
      read: () => keychainStorage.getItem(PENDING_LOGOUT_KEY),
      write: (value) => keychainStorage.setItem(PENDING_LOGOUT_KEY, value),
      clear: () => keychainStorage.removeItem(PENDING_LOGOUT_KEY),
    },
    revokeTokens,
    openExternalUrl: openUrl,
  });
}
