import { tauriHttpClient, type HttpClient } from '../data/http/http-client';
import type { SqlDatabase } from '../data/local/database';
import { migrate } from '../data/local/migrator';
import { createCollectionDataStore, type CollectionDataStoreApi } from './collection-data-store';
import { createResponseStore, type ResponseStoreApi } from './response-store';
import { createWorkspaceStore, type WorkspaceStoreApi } from './workspace-store';

export interface Stores {
  workspace: WorkspaceStoreApi;
  data: CollectionDataStoreApi;
  response: ResponseStoreApi;
}

export async function createStores(
  database: SqlDatabase,
  http: HttpClient = tauriHttpClient,
): Promise<Stores> {
  await migrate(database);
  const stores = {
    workspace: createWorkspaceStore(database),
    data: createCollectionDataStore(database),
    response: createResponseStore(http),
  };
  await stores.data.getState().loadCollections();
  await stores.workspace.getState().initialize();
  return stores;
}
