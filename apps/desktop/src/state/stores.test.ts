import { describe, expect, it } from 'vitest';
import { createMigratedDatabase } from '../test/memory-database';
import { createCollectionDataStore } from './collection-data-store';
import { createStores } from './stores';
import { createWorkspaceStore } from './workspace-store';

const UNTITLED = 'Sin título';

describe('workspace store', () => {
  it('should_restore_open_tabs_when_store_is_recreated', async () => {
    const database = await createMigratedDatabase();
    const data = createCollectionDataStore(database);
    const collectionId = await data.getState().createCollection('Pagos');
    const first = createWorkspaceStore(database);
    await first.getState().openCollection(collectionId);
    await first.getState().openEndpoint(collectionId, 'e1');

    const second = createWorkspaceStore(database);
    await second.getState().initialize();

    expect(second.getState().workspace.activeCollectionId).toBe(collectionId);
    expect(second.getState().workspace.collections[collectionId].openEndpointIds).toEqual(['e1']);
  });

  it('should_drop_tabs_of_missing_collections_when_initialized', async () => {
    const database = await createMigratedDatabase();
    const first = createWorkspaceStore(database);
    await first.getState().openCollection('ghost');

    const second = createWorkspaceStore(database);
    await second.getState().initialize();

    expect(second.getState().workspace.openCollectionIds).toEqual([]);
  });
});

describe('collection data store', () => {
  it('should_list_new_unsaved_endpoint_as_draft_when_created', async () => {
    const database = await createMigratedDatabase();
    const { data } = await createStores(database);
    const collectionId = await data.getState().createCollection('Pagos');

    const endpointId = await data.getState().createEndpointDraft(collectionId, null, UNTITLED);

    const content = data.getState().contents[collectionId];
    expect(content.endpoints).toEqual([]);
    expect(content.drafts.map((draft) => draft.endpointId)).toEqual([endpointId]);
    expect(content.drafts[0].endpoint.name).toBe(UNTITLED);
  });

  it('should_nest_folder_when_parent_is_given', async () => {
    const database = await createMigratedDatabase();
    const { data } = await createStores(database);
    const collectionId = await data.getState().createCollection('Pagos');
    await data.getState().createFolder(collectionId, null, 'Usuarios');
    const parent = data.getState().contents[collectionId].folders[0];

    await data.getState().createFolder(collectionId, parent.id, 'Admin');

    const names = data
      .getState()
      .contents[collectionId].folders.map((folder) => [folder.name, folder.parentId]);
    expect(names).toContainEqual(['Admin', parent.id]);
  });
});

describe('saving drafts', () => {
  it('should_insert_endpoint_and_remove_draft_when_unsaved_endpoint_is_saved', async () => {
    const database = await createMigratedDatabase();
    const { data } = await createStores(database);
    const collectionId = await data.getState().createCollection('Pagos');
    const endpointId = await data.getState().createEndpointDraft(collectionId, null, UNTITLED);

    await data.getState().saveDrafts(collectionId, [endpointId]);

    const content = data.getState().contents[collectionId];
    expect(content.endpoints.map((endpoint) => endpoint.id)).toEqual([endpointId]);
    expect(content.drafts).toEqual([]);
  });
});
