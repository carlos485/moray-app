import { tauriHttpClient, type HttpClient } from '../data/http/http-client';
import type { SqlDatabase } from '../data/local/database';
import { migrate } from '../data/local/migrator';
import type { SyncEngine } from '../data/sync/engine';
import type { ScriptRunner } from '../data/scripts/script-runner';
import { workerScriptRunner } from '../data/scripts/worker-script-runner';
import { unavailableVaultClient } from '../data/vault/vault-client';
import { scriptMessages } from '../i18n/script-messages';
import { createCollectionDataStore, type CollectionDataStoreApi } from './collection-data-store';
import { toSendOptions } from '../core/settings/settings';
import { createResponseStore, type ResponseStoreApi } from './response-store';
import { createSettingsStore, type SettingsStoreApi } from './settings-store';
import { createVaultStore, type VaultStoreApi } from './vault-store';
import { createWorkspaceStore, type WorkspaceStoreApi } from './workspace-store';

export interface Stores {
  workspace: WorkspaceStoreApi;
  data: CollectionDataStoreApi;
  response: ResponseStoreApi;
  vault: VaultStoreApi;
  settings: SettingsStoreApi;
  /** `null` when the stores run without an account, e.g. in tests. */
  sync: SyncEngine | null;
}

const LOCAL_USER_ID = 'local';

export async function createStores(
  database: SqlDatabase,
  http: HttpClient = tauriHttpClient,
  sync: SyncEngine | null = null,
  vault: VaultStoreApi | null = null,
  scriptRunner: ScriptRunner = workerScriptRunner,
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
  const data = createCollectionDataStore(database);
  const settings = createSettingsStore(database);
  const stores = {
    workspace: createWorkspaceStore(database),
    data,
    response: createResponseStore(
      http,
      vaultStore,
      {
        runner: scriptRunner,
        messages: scriptMessages,
        applyEnvPlans: (collectionId, plans) => data.getState().applyEnvPlans(collectionId, plans),
      },
      () => toSendOptions(settings.getState().settings),
    ),
    vault: vaultStore,
    settings,
    sync,
  };
  await settings.getState().load();
  await stores.data.getState().loadCollections();
  await stores.workspace.getState().initialize();
  return stores;
}
