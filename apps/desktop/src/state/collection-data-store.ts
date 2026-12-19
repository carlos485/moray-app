import { createStore, type StoreApi } from 'zustand/vanilla';
import { HttpMethod } from '../core/model';
import type { SqlDatabase } from '../data/local/database';
import { createCollection, listCollections } from '../data/local/repositories/collections';
import { deleteDraft, listDrafts, putDraft } from '../data/local/repositories/drafts';
import {
  createEndpoint,
  deleteEndpoint,
  listEndpoints,
  saveEndpoint,
} from '../data/local/repositories/endpoints';
import {
  createFolder,
  deleteFolder,
  listFolders,
  renameFolder,
} from '../data/local/repositories/folders';
import type {
  CollectionRecord,
  DraftRecord,
  EndpointRecord,
  FolderRecord,
} from '../data/local/records';
import { newId } from '../data/local/sql';

export interface CollectionContent {
  folders: FolderRecord[];
  endpoints: EndpointRecord[];
  drafts: DraftRecord[];
}

export interface CollectionDataStore {
  collections: CollectionRecord[];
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
  deleteEndpoint: (endpoint: EndpointRecord) => Promise<void>;
  discardDraft: (collectionId: string, endpointId: string) => Promise<void>;
  /** Turns drafts into saved endpoints: updates existing ones and inserts new unsaved ones. */
  saveDrafts: (collectionId: string, endpointIds: string[]) => Promise<void>;
  createFolder: (collectionId: string, parentId: string | null, name: string) => Promise<void>;
  renameFolder: (folder: FolderRecord, name: string) => Promise<void>;
  deleteFolder: (folder: FolderRecord) => Promise<void>;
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

export function createCollectionDataStore(database: SqlDatabase): CollectionDataStoreApi {
  return createStore<CollectionDataStore>((set, get) => {
    const loadContent = async (collectionId: string): Promise<CollectionContent> => {
      const [folders, endpoints, drafts] = await Promise.all([
        listFolders(database, collectionId),
        listEndpoints(database, collectionId),
        listDrafts(database, collectionId),
      ]);
      const content = { folders, endpoints, drafts };
      set((state) => ({ contents: { ...state.contents, [collectionId]: content } }));
      return content;
    };

    return {
      collections: [],
      contents: {},
      loadCollections: async () => set({ collections: await listCollections(database) }),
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
      deleteEndpoint: async (endpoint) => {
        await deleteEndpoint(database, endpoint.id);
        await loadContent(endpoint.collectionId);
      },
      discardDraft: async (collectionId, endpointId) => {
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
        await deleteFolder(database, folder);
        await loadContent(folder.collectionId);
      },
    };
  });
}
