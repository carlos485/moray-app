import { describe, expect, it } from 'vitest';
import { customVariable, variable } from '../core/variables/test-fixtures';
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

describe('endpoint editing', () => {
  async function createEditableEndpoint() {
    const database = await createMigratedDatabase();
    const stores = await createStores(database);
    const collectionId = await stores.data.getState().createCollection('Pagos');
    const endpointId = await stores.data
      .getState()
      .createEndpointDraft(collectionId, null, UNTITLED);
    const draft = stores.data.getState().contents[collectionId].drafts[0];
    return { database, stores, collectionId, endpointId, endpoint: draft.endpoint };
  }

  it('should_show_edit_in_memory_immediately_when_endpoint_is_edited', async () => {
    const { stores, collectionId, endpoint } = await createEditableEndpoint();

    stores.data.getState().editEndpoint({ ...endpoint, url: '/users' });

    const [draft] = stores.data.getState().contents[collectionId].drafts;
    expect(draft.endpoint.url).toBe('/users');
  });

  it('should_keep_edit_when_content_is_reloaded_before_the_debounce_fires', async () => {
    const { stores, collectionId, endpoint } = await createEditableEndpoint();
    stores.data.getState().editEndpoint({ ...endpoint, url: '/users' });

    const content = await stores.data.getState().loadContent(collectionId);

    expect(content.drafts[0].endpoint.url).toBe('/users');
  });

  it('should_turn_edit_into_saved_endpoint_when_drafts_are_saved', async () => {
    const { stores, collectionId, endpointId, endpoint } = await createEditableEndpoint();
    stores.data.getState().editEndpoint({ ...endpoint, url: '/users' });

    await stores.data.getState().saveDrafts(collectionId, [endpointId]);

    const content = stores.data.getState().contents[collectionId];
    expect(content.drafts).toEqual([]);
    expect(content.endpoints[0].url).toBe('/users');
  });

  it('should_not_recreate_draft_when_it_was_discarded_after_an_edit', async () => {
    const { stores, collectionId, endpointId, endpoint } = await createEditableEndpoint();
    stores.data.getState().editEndpoint({ ...endpoint, url: '/users' });

    await stores.data.getState().discardDraft(collectionId, endpointId);
    const content = await stores.data.getState().loadContent(collectionId);

    expect(content.drafts).toEqual([]);
  });
});

describe('active environment', () => {
  it('should_restore_active_environment_when_store_is_recreated', async () => {
    const database = await createMigratedDatabase();
    const data = createCollectionDataStore(database);
    const collectionId = await data.getState().createCollection('Pagos');
    const first = createWorkspaceStore(database);
    await first.getState().setActiveEnvironment(collectionId, 'qa');

    const second = createWorkspaceStore(database);
    await second.getState().initialize();

    expect(second.getState().workspace.activeEnvironmentIds[collectionId]).toBe('qa');
  });

  it('should_forget_environment_when_none_is_selected', async () => {
    const database = await createMigratedDatabase();
    const store = createWorkspaceStore(database);
    await store.getState().setActiveEnvironment('c1', 'qa');

    await store.getState().setActiveEnvironment('c1', null);

    expect(store.getState().workspace.activeEnvironmentIds).toEqual({});
  });
});

describe('environments and variables', () => {
  async function createCollectionWithStores() {
    const database = await createMigratedDatabase();
    const stores = await createStores(database);
    const collectionId = await stores.data.getState().createCollection('Pagos');
    return { stores, collectionId };
  }

  const environmentNames = (stores: Awaited<ReturnType<typeof createStores>>, id: string) =>
    stores.data.getState().contents[id].environments.map((environment) => environment.name);

  it('should_list_environments_in_creation_order_when_several_are_created', async () => {
    const { stores, collectionId } = await createCollectionWithStores();

    await stores.data.getState().createEnvironment(collectionId, 'qa');
    await stores.data.getState().createEnvironment(collectionId, 'prod');

    expect(environmentNames(stores, collectionId)).toEqual(['qa', 'prod']);
  });

  it('should_swap_neighbours_when_environment_is_moved_up', async () => {
    const { stores, collectionId } = await createCollectionWithStores();
    await stores.data.getState().createEnvironment(collectionId, 'qa');
    await stores.data.getState().createEnvironment(collectionId, 'prod');
    const prod = stores.data.getState().contents[collectionId].environments[1];

    await stores.data.getState().moveEnvironment(prod, -1);

    expect(environmentNames(stores, collectionId)).toEqual(['prod', 'qa']);
  });

  it('should_keep_order_when_first_environment_is_moved_up', async () => {
    const { stores, collectionId } = await createCollectionWithStores();
    await stores.data.getState().createEnvironment(collectionId, 'qa');
    await stores.data.getState().createEnvironment(collectionId, 'prod');
    const qa = stores.data.getState().contents[collectionId].environments[0];

    await stores.data.getState().moveEnvironment(qa, -1);

    expect(environmentNames(stores, collectionId)).toEqual(['qa', 'prod']);
  });

  it('should_normalize_base_url_when_environment_is_saved', async () => {
    const { stores, collectionId } = await createCollectionWithStores();
    await stores.data.getState().createEnvironment(collectionId, 'qa');
    const qa = stores.data.getState().contents[collectionId].environments[0];

    await stores.data.getState().saveEnvironment({ ...qa, baseUrl: 'https://qa.api.com/v1/' });

    expect(stores.data.getState().contents[collectionId].environments[0].baseUrl).toBe(
      'https://qa.api.com/v1',
    );
  });

  it('should_remove_environment_and_its_variables_when_it_is_deleted', async () => {
    const { stores, collectionId } = await createCollectionWithStores();
    const environmentId = await stores.data.getState().createEnvironment(collectionId, 'qa');
    await stores.data.getState().saveVariable({
      ...variable('host', 'x'),
      collectionId,
      environmentId,
    });
    const qa = stores.data.getState().contents[collectionId].environments[0];

    await stores.data.getState().deleteEnvironment(qa);

    const content = stores.data.getState().contents[collectionId];
    expect(content.environments).toEqual([]);
    expect(content.variables).toEqual([]);
  });

  it('should_create_then_update_variable_when_saved_twice_with_same_id', async () => {
    const { stores, collectionId } = await createCollectionWithStores();
    const record = { ...variable('host', 'a'), collectionId, environmentId: null };

    await stores.data.getState().saveVariable(record);
    await stores.data.getState().saveVariable({ ...record, value: 'b' });

    const { variables } = stores.data.getState().contents[collectionId];
    expect(variables.map((item) => item.value)).toEqual(['b']);
  });

  it('should_hide_variable_from_content_when_it_is_deleted', async () => {
    const { stores, collectionId } = await createCollectionWithStores();
    const record = { ...variable('host', 'a'), collectionId, environmentId: null };
    await stores.data.getState().saveVariable(record);

    await stores.data.getState().deleteVariable(record);

    expect(stores.data.getState().contents[collectionId].variables).toEqual([]);
  });

  it('should_store_collection_auth_when_it_is_saved', async () => {
    const { stores, collectionId } = await createCollectionWithStores();

    await stores.data.getState().saveCollectionAuth(collectionId, { type: 'bearer', token: 't' });

    const collection = stores.data.getState().collections.find((item) => item.id === collectionId);
    expect(collection?.auth).toEqual({ type: 'bearer', token: 't' });
  });
});

describe('custom variables', () => {
  const everywhere = { kind: 'all' } as const;

  async function createStoresWithCollection() {
    const stores = await createStores(await createMigratedDatabase());
    const collectionId = await stores.data.getState().createCollection('Pagos');
    return { stores, collectionId };
  }

  it('should_list_custom_variable_with_its_targets_when_saved', async () => {
    const { stores } = await createStoresWithCollection();

    await stores.data.getState().saveCustomVariable(customVariable('token', 'abc', [everywhere]));

    const [saved] = stores.data.getState().customVariables;
    expect(saved).toMatchObject({ key: 'token', value: 'abc', targets: [everywhere] });
  });

  it('should_replace_targets_when_saved_again_with_the_same_id', async () => {
    const { stores, collectionId } = await createStoresWithCollection();
    const record = customVariable('token', 'abc', [everywhere]);
    await stores.data.getState().saveCustomVariable(record);

    await stores.data
      .getState()
      .saveCustomVariable({ ...record, targets: [{ kind: 'collection', collectionId }] });

    const variables = stores.data.getState().customVariables;
    expect(variables).toHaveLength(1);
    expect(variables[0].targets).toEqual([{ kind: 'collection', collectionId }]);
  });

  it('should_remove_custom_variable_when_deleted', async () => {
    const { stores } = await createStoresWithCollection();
    const record = customVariable('token', 'abc', [everywhere]);
    await stores.data.getState().saveCustomVariable(record);

    await stores.data.getState().deleteCustomVariable(record);

    expect(stores.data.getState().customVariables).toEqual([]);
  });

  it('should_load_every_collection_content_when_loading_all', async () => {
    const { stores } = await createStoresWithCollection();
    const second = await stores.data.getState().createCollection('Ventas');

    await stores.data.getState().loadAllContents();

    expect(Object.keys(stores.data.getState().contents)).toContain(second);
  });
});

describe('restart', () => {
  it('should_restore_drafts_of_several_endpoints_and_the_selection_when_stores_are_recreated', async () => {
    const database = await createMigratedDatabase();
    const first = await createStores(database);
    const collectionId = await first.data.getState().createCollection('Pagos');
    await first.workspace.getState().openCollection(collectionId);
    const idA = await first.data.getState().createEndpointDraft(collectionId, null, 'A');
    const idB = await first.data.getState().createEndpointDraft(collectionId, null, 'B');
    await first.workspace.getState().openEndpoint(collectionId, idA);
    await first.workspace.getState().openEndpoint(collectionId, idB);
    const [draftA, draftB] = first.data.getState().contents[collectionId].drafts;
    first.data.getState().editEndpoint({ ...draftA.endpoint, url: '/a' });
    first.data.getState().editEndpoint({ ...draftB.endpoint, url: '/b' });
    await first.data.getState().loadContent(collectionId);

    const second = await createStores(database);
    const content = await second.data.getState().loadContent(collectionId);

    expect(content.drafts.map((draft) => draft.endpoint.url).sort()).toEqual(['/a', '/b']);
    expect(second.workspace.getState().workspace.collections[collectionId]).toEqual({
      openEndpointIds: [idA, idB],
      selectedEndpointId: idB,
    });
  });
});
