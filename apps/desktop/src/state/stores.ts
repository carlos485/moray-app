import { tauriHttpClient, type HttpClient } from '../data/http/http-client';
import type { SqlDatabase } from '../data/local/database';
import { migrate } from '../data/local/migrator';
import type { SyncEngine } from '../data/sync/engine';
import { createCollectionDataStore, type CollectionDataStoreApi } from './collection-data-store';
import { createResponseStore, type ResponseStoreApi } from './response-store';
import { createWorkspaceStore, type WorkspaceStoreApi } from './workspace-store';

export interface Stores {
  workspace: WorkspaceStoreApi;
  data: CollectionDataStoreApi;
  response: ResponseStoreApi;
  /** `null` when the stores run without an account, e.g. in tests. */
  sync: SyncEngine | null;
}

export async function createStores(
  database: SqlDatabase,
  http: HttpClient = tauriHttpClient,
  sync: SyncEngine | null = null,
): Promise<Stores> {
  await migrate(database);
  const stores = {
    workspace: createWorkspaceStore(database),
    data: createCollectionDataStore(database),
    response: createResponseStore(http),
    sync,
  };
  await stores.data.getState().loadCollections();
  await stores.workspace.getState().initialize();
  return stores;
}
