import type { SqlDatabase } from '../data/local/database';
import { migrate } from '../data/local/migrator';
import { createCollectionDataStore, type CollectionDataStoreApi } from './collection-data-store';
import { createWorkspaceStore, type WorkspaceStoreApi } from './workspace-store';

export interface Stores {
  workspace: WorkspaceStoreApi;
  data: CollectionDataStoreApi;
}

export async function createStores(database: SqlDatabase): Promise<Stores> {
  await migrate(database);
  const stores = {
    workspace: createWorkspaceStore(database),
    data: createCollectionDataStore(database),
  };
  await stores.data.getState().loadCollections();
  await stores.workspace.getState().initialize();
  return stores;
}
