import { createStore, type StoreApi } from 'zustand/vanilla';
import type { SqlDatabase } from '../data/local/database';
import { listCollections } from '../data/local/repositories/collections';
import { getUiState, setUiState } from '../data/local/repositories/ui-state';
import {
  EMPTY_WORKSPACE,
  activateCollection,
  closeCollection,
  closeEndpoint,
  dismissEnvironmentHint,
  openCollection,
  setActiveEnvironment,
  openEndpoint,
  pruneEndpoints,
  pruneWorkspace,
  selectEndpoint,
  showHome,
  type WorkspaceState,
} from './workspace-logic';

const WORKSPACE_KEY = 'workspace';

export interface WorkspaceStore {
  workspace: WorkspaceState;
  ready: boolean;
  initialize: () => Promise<void>;
  openCollection: (collectionId: string) => Promise<void>;
  activateCollection: (collectionId: string) => Promise<void>;
  closeCollection: (collectionId: string) => Promise<void>;
  showHome: () => Promise<void>;
  openEndpoint: (collectionId: string, endpointId: string) => Promise<void>;
  selectEndpoint: (collectionId: string, endpointId: string) => Promise<void>;
  closeEndpoint: (collectionId: string, endpointId: string) => Promise<void>;
  setActiveEnvironment: (collectionId: string, environmentId: string | null) => Promise<void>;
  dismissEnvironmentHint: (collectionId: string) => Promise<void>;
  /** Closes open endpoints that no longer exist once a collection's data has been loaded. */
  pruneEndpoints: (collectionId: string, existingEndpointIds: ReadonlySet<string>) => Promise<void>;
}

export type WorkspaceStoreApi = StoreApi<WorkspaceStore>;

export function createWorkspaceStore(database: SqlDatabase): WorkspaceStoreApi {
  return createStore<WorkspaceStore>((set, get) => {
    const apply = async (transition: (state: WorkspaceState) => WorkspaceState) => {
      const next = transition(get().workspace);
      if (next === get().workspace) return;
      set({ workspace: next });
      await setUiState(database, WORKSPACE_KEY, next);
    };

    return {
      workspace: EMPTY_WORKSPACE,
      ready: false,
      initialize: async () => {
        const saved =
          (await getUiState<WorkspaceState>(database, WORKSPACE_KEY)) ?? EMPTY_WORKSPACE;
        const existingIds = new Set(
          (await listCollections(database)).map((collection) => collection.id),
        );
        set({
          workspace: pruneWorkspace({ ...EMPTY_WORKSPACE, ...saved }, existingIds),
          ready: true,
        });
      },
      openCollection: (collectionId) => apply((state) => openCollection(state, collectionId)),
      activateCollection: (collectionId) =>
        apply((state) => activateCollection(state, collectionId)),
      closeCollection: (collectionId) => apply((state) => closeCollection(state, collectionId)),
      showHome: () => apply(showHome),
      openEndpoint: (collectionId, endpointId) =>
        apply((state) => openEndpoint(state, collectionId, endpointId)),
      selectEndpoint: (collectionId, endpointId) =>
        apply((state) => selectEndpoint(state, collectionId, endpointId)),
      closeEndpoint: (collectionId, endpointId) =>
        apply((state) => closeEndpoint(state, collectionId, endpointId)),
      setActiveEnvironment: (collectionId, environmentId) =>
        apply((state) => setActiveEnvironment(state, collectionId, environmentId)),
      dismissEnvironmentHint: (collectionId) =>
        apply((state) => dismissEnvironmentHint(state, collectionId)),
      pruneEndpoints: (collectionId, existingEndpointIds) =>
        apply((state) => pruneEndpoints(state, collectionId, existingEndpointIds)),
    };
  });
}
