import { tauriHttpClient, type HttpClient } from '../data/http/http-client';
import type { SqlDatabase } from '../data/local/database';
import { migrate } from '../data/local/migrator';
import type { SyncEngine } from '../data/sync/engine';
import { unavailableVaultClient } from '../data/vault/vault-client';
import { createCollectionDataStore, type CollectionDataStoreApi } from './collection-data-store';
import { createResponseStore, type ResponseStoreApi } from './response-store';
import { createVaultStore, type VaultStoreApi } from './vault-store';
import { createWorkspaceStore, type WorkspaceStoreApi } from './workspace-store';

export interface Stores {
  workspace: WorkspaceStoreApi;
  data: CollectionDataStoreApi;
  response: ResponseStoreApi;
  vault: VaultStoreApi;
  /** `null` when the stores run without an account, e.g. in tests. */
  sync: SyncEngine | null;
}

const LOCAL_USER_ID = 'local';

export async function createStores(
  database: SqlDatabase,
  http: HttpClient = tauriHttpClient,
  sync: SyncEngine | null = null,
  vault: VaultStoreApi | null = null,
): Promise<Stores> {
  await migrate(database);
  const vaultStore =
    vault ??
    createVaultStore({
      userId: LOCAL_USER_ID,
      client: unavailableVaultClient,
      remote: null,
      database,
    });
  const stores = {
    workspace: createWorkspaceStore(database),
    data: createCollectionDataStore(database),
    response: createResponseStore(http, vaultStore),
    vault: vaultStore,
    sync,
  };
  await stores.data.getState().loadCollections();
  await stores.workspace.getState().initialize();
  return stores;
}
