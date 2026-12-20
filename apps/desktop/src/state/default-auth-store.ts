import { userDatabaseFileName } from '../core/session/session';
import { tauriDeepLinks } from '../data/auth/deep-link';
import { createTauriAuthService } from '../data/auth/tauri-auth-service';
import { deleteUserDatabase } from '../data/local/local-files';
import { tauriVaultClient } from '../data/vault/vault-client';
import { createAuthStore, type AuthStoreApi } from './auth-store';
import { forgetUserStores } from './bootstrap';

let instance: AuthStoreApi | null = null;

/** One store for the whole app run; memoized so StrictMode never creates two clients. */
export function getDefaultAuthStore(): AuthStoreApi {
  instance ??= createAuthStore({
    service: createTauriAuthService(),
    deepLinks: tauriDeepLinks,
    forgetDevice: (userId) => tauriVaultClient.forgetDevice(userId),
    deleteLocalData: async (userId) => {
      forgetUserStores(userId);
      await deleteUserDatabase(userDatabaseFileName(userId));
    },
  });
  return instance;
}
