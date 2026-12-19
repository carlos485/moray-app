import { createClient } from '@supabase/supabase-js';
import { openUrl } from '@tauri-apps/plugin-opener';
import { createAuthService, SESSION_STORAGE_KEY, type AuthService } from './auth-service';
import { keychainStorage } from './keychain-storage';

export function createTauriAuthService(): AuthService {
  const client = createClient(
    import.meta.env.VITE_SUPABASE_URL,
    import.meta.env.VITE_SUPABASE_ANON_KEY,
    {
      auth: {
        flowType: 'pkce',
        storage: keychainStorage,
        storageKey: SESSION_STORAGE_KEY,
        persistSession: true,
        autoRefreshToken: true,
        // The webview URL never carries the session; callbacks arrive as moray:// deep links.
        detectSessionInUrl: false,
      },
    },
  );

  return createAuthService({
    auth: client.auth,
    readStoredSession: () => keychainStorage.getItem(SESSION_STORAGE_KEY),
    openExternalUrl: openUrl,
  });
}
