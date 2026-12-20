import { userDatabaseFileName } from '../core/session/session';
import { getSupabaseClient } from '../data/auth/supabase-client';
import { tauriHttpClient } from '../data/http/http-client';
import { adoptLegacyDatabase } from '../data/local/local-files';
import { migrate } from '../data/local/migrator';
import { observeWrites } from '../data/local/observable-database';
import { openTauriDatabase } from '../data/local/tauri-database';
import { browserNetwork } from '../data/sync/browser-network';
import { createSyncEngine } from '../data/sync/engine';
import { createSupabaseRemote } from '../data/sync/supabase-remote';
import { tauriVaultClient } from '../data/vault/vault-client';
import { createSupabaseVaultRemote } from '../data/vault/vault-remote';
import { createStores, type Stores } from './stores';
import { createVaultStore } from './vault-store';

const pendingByUser = new Map<string, Promise<Stores>>();

async function openUserStores(userId: string, userFile: string): Promise<Stores> {
  await adoptLegacyDatabase(userFile);
  const database = await openTauriDatabase(userFile);
  // Migrate first so the outbox triggers exist before anything can write.
  await migrate(database);

  // The engine writes through the raw database; only the UI's writes wake it up.
  const observed = observeWrites(database);
  const sync = createSyncEngine({
    database,
    remote: createSupabaseRemote(getSupabaseClient()),
    network: browserNetwork,
  });
  const vault = createVaultStore({
    userId,
    client: tauriVaultClient,
    remote: createSupabaseVaultRemote(getSupabaseClient(), userId),
    database,
  });
  const stores = await createStores(observed.database, tauriHttpClient, sync, vault);
  await vault.getState().initialize();
  observed.onWrite(sync.notifyLocalWrite);
  return stores;
}

/** Memoized per user so React StrictMode's double effect run opens each database only once.
 * A failed attempt is forgotten so a retry can succeed. */
export function bootstrapStores(userId: string): Promise<Stores> {
  const userFile = userDatabaseFileName(userId);
  let pending = pendingByUser.get(userFile);
  if (!pending) {
    pending = openUserStores(userId, userFile);
    pendingByUser.set(userFile, pending);
    pending.catch(() => pendingByUser.delete(userFile));
  }
  return pending;
}

export function forgetUserStores(userId: string): void {
  pendingByUser.delete(userDatabaseFileName(userId));
}
