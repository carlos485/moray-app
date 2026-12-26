import { DEFAULT_ENVIRONMENT_COLOR } from '../core/collections/collection-color';
import { createStore, type StoreApi } from 'zustand/vanilla';
import type { EnvPlan } from '../core/scripts/env-set';
import type {
  ImportedCollection,
  ImportedEndpoint,
  ImportedEnvironment,
} from '../core/importers/types';
import { HttpMethod, type Auth } from '../core/model';
import type { CustomVariable } from '../core/variables/types';
import type { SqlDatabase } from '../data/local/database';
import {
  writeImportedCollection,
  writeImportedEndpoint,
  writeImportedEnvironment,
} from '../data/local/import-writer';
import {
  createCollection,
  listCollections,
  listCollectionSummaries,
  updateCollection,
  type CollectionSummary,
} from '../data/local/repositories/collections';
import {
  createCustomVariable,
  deleteCustomVariable,
  listCustomVariables,
  updateCustomVariable,
} from '../data/local/repositories/custom-variables';
import { deleteDraft, listDrafts, putDraft } from '../data/local/repositories/drafts';
import {
  createEndpoint,
  deleteEndpoint,
  listEndpoints,
  saveEndpoint,
} from '../data/local/repositories/endpoints';
import { createEnvironmentWithSetup } from '../data/local/repositories/environment-setup';
import { buildEnvironmentSetup, type NewEnvironmentInput } from './environment-setup';
import {
  createEnvironment,
  deleteEnvironment,
  listEnvironments,
  updateEnvironment,
} from '../data/local/repositories/environments';
import {
  createFolder,
  deleteFolder,
  listFolders,
  renameFolder,
} from '../data/local/repositories/folders';
import {
  createVariable,
  deleteVariable,
  listVariables,
  updateVariable,
} from '../data/local/repositories/variables';
import type {
  CollectionRecord,
  DraftRecord,
  EndpointRecord,
  EnvironmentRecord,
  FolderRecord,
  VariableRecord,
} from '../data/local/records';
import { newId } from '../data/local/sql';
import { overlayUnsavedDrafts, upsertDraft } from './draft-records';
import { createDraftWriter } from './draft-writer';
import { endpointIdsInFolder } from './folder-tree';
import {
  listProtectedVariables,
  type ProtectedVariable,
} from '../data/local/repositories/protected-variables';

export interface CollectionContent {
  folders: FolderRecord[];
  endpoints: EndpointRecord[];
  drafts: DraftRecord[];
  environments: EnvironmentRecord[];
  /** Variables of the collection (`environmentId === null`) and of all its environments. */
  variables: VariableRecord[];
}

export interface CollectionDataStore {
  collections: CollectionRecord[];
  customVariables: CustomVariable[];
  contents: Record<string, CollectionContent>;
  loadCollections: () => Promise<void>;
  loadContent: (collectionId: string) => Promise<CollectionContent>;
  createCollection: (name: string) => Promise<string>;
  /** Creates an unsaved endpoint: it lives only as a draft until the user saves it (SPEC §3.3). */
  createEndpointDraft: (
    collectionId: string,
    folderId: string | null,
    untitledName: string,
  ) => Promise<string>;
  /** Applies an edit to the in-memory draft at once; it reaches SQLite after a short debounce. */
  editEndpoint: (endpoint: EndpointRecord) => void;
  deleteEndpoint: (endpoint: EndpointRecord) => Promise<void>;
  discardDraft: (collectionId: string, endpointId: string) => Promise<void>;
  /** Turns drafts into saved endpoints: updates existing ones and inserts new unsaved ones. */
  saveDrafts: (collectionId: string, endpointIds: string[]) => Promise<void>;
  createFolder: (collectionId: string, parentId: string | null, name: string) => Promise<void>;
  renameFolder: (folder: FolderRecord, name: string) => Promise<void>;
  deleteFolder: (folder: FolderRecord) => Promise<void>;
  createEnvironment: (collectionId: string, name: string) => Promise<string>;
  /** Creates the environment with its variables and rewritten endpoint URLs in one transaction. */
  createEnvironmentWithSetup: (collectionId: string, input: NewEnvironmentInput) => Promise<string>;
  saveEnvironment: (environment: EnvironmentRecord) => Promise<void>;
  /** Swaps the environment with its neighbour: `-1` moves it up, `1` down. */
  moveEnvironment: (environment: EnvironmentRecord, direction: -1 | 1) => Promise<void>;
  deleteEnvironment: (environment: EnvironmentRecord) => Promise<void>;
  /** Creates the variable, or updates it when it already exists. */
  /** Each import returns the id of what it created (SPEC §13). */
  importCollection: (imported: ImportedCollection) => Promise<string>;
  importEnvironment: (collectionId: string, imported: ImportedEnvironment) => Promise<string>;
  importEndpoint: (collectionId: string, imported: ImportedEndpoint) => Promise<string>;
  /** Stores the outcome of `moray.env.set` calls (SPEC §8.2). */
  applyEnvPlans: (collectionId: string, plans: EnvPlan[]) => Promise<void>;
  saveVariable: (variable: VariableRecord) => Promise<void>;
  deleteVariable: (variable: VariableRecord) => Promise<void>;
  saveCollectionAuth: (collectionId: string, auth: Auth) => Promise<void>;
  /** Creates the personal variable, or replaces it and its targets when it already exists. */
  saveCustomVariable: (variable: CustomVariable) => Promise<void>;
  deleteCustomVariable: (variable: CustomVariable) => Promise<void>;
  /** Loads every collection's content, e.g. to pick targets for a personal variable. */
  loadAllContents: () => Promise<void>;
  /** Counts and last change of every collection, for the picker. */
  loadSummaries: () => Promise<CollectionSummary[]>;
  /** For the vault page: protected variables across collections and personal ones. */
  loadProtectedVariables: () => Promise<ProtectedVariable[]>;
}

export type CollectionDataStoreApi = StoreApi<CollectionDataStore>;

function newEndpointRecord(
  collectionId: string,
  folderId: string | null,
  name: string,
): EndpointRecord {
  return {
    id: newId(),
    collectionId,
    folderId,
    name,
    method: HttpMethod.Get,
    url: '',
    params: [],
    headers: [],
    body: { type: 'none' },
    auth: { type: 'inherit' },
    preScript: '',
    postScript: '',
    sortOrder: 0,
    rev: 0,
  };
}

function swapped<Item>(items: Item[], index: number, other: number): Item[] {
  const next = [...items];
  [next[index], next[other]] = [next[other], next[index]];
  return next;
}

export function createCollectionDataStore(database: SqlDatabase): CollectionDataStoreApi {
  const draftWriter = createDraftWriter(database);

  return createStore<CollectionDataStore>((set, get) => {
    const loadContent = async (collectionId: string): Promise<CollectionContent> => {
      await draftWriter.flush();
      const [folders, endpoints, drafts, environments, variables] = await Promise.all([
        listFolders(database, collectionId),
        listEndpoints(database, collectionId),
        listDrafts(database, collectionId),
        listEnvironments(database, collectionId),
        listVariables(database, collectionId),
      ]);
      const unsaved = draftWriter
        .unsaved()
        .filter((endpoint) => endpoint.collectionId === collectionId);
      const content = {
        folders,
        endpoints,
        drafts: overlayUnsavedDrafts(drafts, endpoints, unsaved),
        environments,
        variables,
      };
      set((state) => ({ contents: { ...state.contents, [collectionId]: content } }));
      return content;
    };

    return {
      collections: [],
      customVariables: [],
      contents: {},
      loadCollections: async () => {
        const [collections, customVariables] = await Promise.all([
          listCollections(database),
          listCustomVariables(database),
        ]);
        set({ collections, customVariables });
      },
      loadContent,
      createCollection: async (name) => {
        const id = newId();
        await createCollection(database, { id, name });
        await get().loadCollections();
        return id;
      },
      createEndpointDraft: async (collectionId, folderId, untitledName) => {
        const endpoint = newEndpointRecord(collectionId, folderId, untitledName);
        await putDraft(database, endpoint);
        await loadContent(collectionId);
        return endpoint.id;
      },
      editEndpoint: (endpoint) => {
        const content = get().contents[endpoint.collectionId];
        if (!content) return;
        const drafts = upsertDraft(content.drafts, content.endpoints, endpoint);
        set((state) => ({
          contents: { ...state.contents, [endpoint.collectionId]: { ...content, drafts } },
        }));
        draftWriter.schedule(endpoint);
      },
      deleteEndpoint: async (endpoint) => {
        draftWriter.cancel(endpoint.id);
        await deleteEndpoint(database, endpoint.id);
        await loadContent(endpoint.collectionId);
      },
      discardDraft: async (collectionId, endpointId) => {
        draftWriter.cancel(endpointId);
        await deleteDraft(database, endpointId);
        await loadContent(collectionId);
      },
      saveDrafts: async (collectionId, endpointIds) => {
        const { endpoints, drafts } =
          get().contents[collectionId] ?? (await loadContent(collectionId));
        const savedIds = new Set(endpoints.map((endpoint) => endpoint.id));
        for (const draft of drafts.filter((candidate) =>
          endpointIds.includes(candidate.endpointId),
        )) {
          draftWriter.cancel(draft.endpointId);
          if (savedIds.has(draft.endpointId)) {
            await saveEndpoint(database, draft.endpoint);
          } else {
            await createEndpoint(database, draft.endpoint);
            await deleteDraft(database, draft.endpointId);
          }
        }
        await loadContent(collectionId);
      },
      createFolder: async (collectionId, parentId, name) => {
        await createFolder(database, { id: newId(), collectionId, parentId, name, sortOrder: 0 });
        await loadContent(collectionId);
      },
      renameFolder: async (folder, name) => {
        await renameFolder(database, folder.id, name);
        await loadContent(folder.collectionId);
      },
      deleteFolder: async (folder) => {
        const { folders, endpoints } =
          get().contents[folder.collectionId] ?? (await loadContent(folder.collectionId));
        endpointIdsInFolder(folders, endpoints, folder.id).forEach(draftWriter.cancel);
        await deleteFolder(database, folder);
        await loadContent(folder.collectionId);
      },
      createEnvironment: async (collectionId, name) => {
        const { environments } = get().contents[collectionId] ?? (await loadContent(collectionId));
        const id = newId();
        await createEnvironment(database, {
          id,
          collectionId,
          name,
          baseUrl: null,
          color: DEFAULT_ENVIRONMENT_COLOR,
          auth: null,
          sortOrder: environments.length,
        });
        await loadContent(collectionId);
        return id;
      },
      createEnvironmentWithSetup: async (collectionId, input) => {
        const content = get().contents[collectionId] ?? (await loadContent(collectionId));
        const setup = buildEnvironmentSetup(collectionId, content, input, newId);
        await createEnvironmentWithSetup(database, setup);
        await loadContent(collectionId);
        return setup.environment.id;
      },
      saveEnvironment: async (environment) => {
        await updateEnvironment(database, environment);
        await loadContent(environment.collectionId);
      },
      moveEnvironment: async (environment, direction) => {
        const { environments } =
          get().contents[environment.collectionId] ?? (await loadContent(environment.collectionId));
        const index = environments.findIndex((candidate) => candidate.id === environment.id);
        const other = index + direction;
        if (index === -1 || other < 0 || other >= environments.length) return;
        const reordered = swapped(environments, index, other);
        for (const [position, candidate] of reordered.entries()) {
          if (candidate.sortOrder !== position) {
            await updateEnvironment(database, { ...candidate, sortOrder: position });
          }
        }
        await loadContent(environment.collectionId);
      },
      deleteEnvironment: async (environment) => {
        const { environments } =
          get().contents[environment.collectionId] ?? (await loadContent(environment.collectionId));
        await deleteEnvironment(database, environment.id);
        // Keep the order contiguous so a new environment never shares a position.
        const remaining = environments.filter((candidate) => candidate.id !== environment.id);
        for (const [position, candidate] of remaining.entries()) {
          if (candidate.sortOrder !== position) {
            await updateEnvironment(database, { ...candidate, sortOrder: position });
          }
        }
        await loadContent(environment.collectionId);
      },
      importCollection: async (imported) => {
        const id = await writeImportedCollection(database, imported);
        await get().loadCollections();
        await loadContent(id);
        return id;
      },
      importEnvironment: async (collectionId, imported) => {
        const { environments } = get().contents[collectionId] ?? (await loadContent(collectionId));
        const id = await writeImportedEnvironment(
          database,
          collectionId,
          imported,
          environments.length,
        );
        await loadContent(collectionId);
        return id;
      },
      importEndpoint: async (collectionId, imported) => {
        const { endpoints } = get().contents[collectionId] ?? (await loadContent(collectionId));
        const id = await writeImportedEndpoint(
          database,
          collectionId,
          null,
          imported,
          endpoints.length,
        );
        await loadContent(collectionId);
        return id;
      },
      applyEnvPlans: async (collectionId, plans) => {
        if (plans.length === 0) return;
        const { variables } = get().contents[collectionId] ?? (await loadContent(collectionId));
        for (const plan of plans) {
          if (plan.kind === 'update-custom') {
            const custom = get().customVariables.find((candidate) => candidate.id === plan.id);
            if (custom) await updateCustomVariable(database, { ...custom, value: plan.value });
          } else if (plan.kind === 'update-variable') {
            const current = variables.find((candidate) => candidate.id === plan.id);
            if (current) await updateVariable(database, { ...current, value: plan.value });
          } else {
            await createVariable(database, {
              id: plan.id,
              collectionId,
              environmentId: plan.environmentId,
              key: plan.key,
              value: plan.value,
              isSecret: plan.isSecret,
              isProtected: false,
              enabled: true,
            });
          }
        }
        await get().loadCollections();
        await loadContent(collectionId);
      },
      saveVariable: async (variable) => {
        const { variables } =
          get().contents[variable.collectionId] ?? (await loadContent(variable.collectionId));
        const exists = variables.some((candidate) => candidate.id === variable.id);
        await (exists ? updateVariable : createVariable)(database, variable);
        await loadContent(variable.collectionId);
      },
      deleteVariable: async (variable) => {
        await deleteVariable(database, variable.id);
        await loadContent(variable.collectionId);
      },
      saveCustomVariable: async (variable) => {
        const exists = get().customVariables.some((candidate) => candidate.id === variable.id);
        await (exists ? updateCustomVariable : createCustomVariable)(database, variable);
        await get().loadCollections();
      },
      deleteCustomVariable: async (variable) => {
        await deleteCustomVariable(database, variable.id);
        await get().loadCollections();
      },
      loadSummaries: () => listCollectionSummaries(database),
      loadProtectedVariables: () => listProtectedVariables(database),
      loadAllContents: async () => {
        await Promise.all(get().collections.map((collection) => loadContent(collection.id)));
      },
      saveCollectionAuth: async (collectionId, auth) => {
        await updateCollection(database, collectionId, { auth });
        await get().loadCollections();
      },
    };
  });
}
