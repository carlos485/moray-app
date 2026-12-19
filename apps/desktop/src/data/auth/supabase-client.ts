import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { SESSION_STORAGE_KEY } from './auth-service';
import { keychainStorage } from './keychain-storage';

let instance: SupabaseClient | null = null;

/** The one client of the app run: sign-in and sync must share it to share the session. */
export function getSupabaseClient(): SupabaseClient {
  instance ??= createClient(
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
  return instance;
}
