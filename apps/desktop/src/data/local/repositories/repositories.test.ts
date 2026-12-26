import { beforeEach, describe, expect, it } from 'vitest';
import {
  CollectionColor,
  DEFAULT_ENVIRONMENT_COLOR,
} from '../../../core/collections/collection-color';
import { HttpMethod } from '../../../core/model';
import type { CustomTarget } from '../../../core/variables/types';
import { createMigratedDatabase } from '../../../test/memory-database';
import type { SqlDatabase } from '../database';
import { LocalDataError } from '../errors';
import type { EndpointRecord, EnvironmentRecord, FolderRecord, VariableRecord } from '../records';
import {
  createCollection,
  deleteCollection,
  getCollection,
  listCollections,
  updateCollection,
} from './collections';
import {
  createCustomVariable,
  deleteCustomVariable,
  listCustomVariables,
  updateCustomVariable,
} from './custom-variables';
import { deleteDraft, listDrafts, putDraft } from './drafts';
import {
  createEndpoint,
  deleteEndpoint,
  getEndpoint,
  listEndpoints,
  moveEndpoint,
  saveEndpoint,
} from './endpoints';
import {
  createEnvironment,
  deleteEnvironment,
  listEnvironments,
  updateEnvironment,
} from './environments';
import { createEnvironmentWithSetup } from './environment-setup';
import { createFolder, deleteFolder, listFolders, moveFolder, renameFolder } from './folders';
import { getUiState, setUiState } from './ui-state';
import { createVariable, deleteVariable, listVariables, updateVariable } from './variables';

const COLLECTION_ID = 'c1';

function folder(id: string, parentId: string | null = null): FolderRecord {
  return { id, collectionId: COLLECTION_ID, parentId, name: id, sortOrder: 0 };
}

function endpoint(id: string, overrides: Partial<EndpointRecord> = {}): EndpointRecord {
  return {
    id,
    collectionId: COLLECTION_ID,
    folderId: null,
    name: id,
    method: HttpMethod.Get,
    url: '/users',
    params: [],
    headers: [{ key: 'X', value: '1', enabled: true }],
    body: { type: 'json', content: '{"a":1}' },
    auth: { type: 'inherit' },
    preScript: '',
    postScript: '',
    sortOrder: 0,
    rev: 0,
    ...overrides,
  };
}

function environment(id: string, overrides: Partial<EnvironmentRecord> = {}): EnvironmentRecord {
  return {
    id,
    collectionId: COLLECTION_ID,
    name: id,
    baseUrl: null,
    color: DEFAULT_ENVIRONMENT_COLOR,
    auth: null,
    sortOrder: 0,
    ...overrides,
  };
}

function variable(
  id: string,
  key: string,
  overrides: Partial<VariableRecord> = {},
): VariableRecord {
  return {
    id,
    collectionId: COLLECTION_ID,
    environmentId: null,
    key,
    value: 'v',
    enabled: true,
    isSecret: false,
    isProtected: false,
    ...overrides,
  };
}

let database: SqlDatabase;

beforeEach(async () => {
  database = await createMigratedDatabase();
  await createCollection(database, { id: COLLECTION_ID, name: 'Pagos' });
});

describe('collections', () => {
  it('should_create_list_and_update_a_collection', async () => {
    await updateCollection(database, COLLECTION_ID, {
      name: 'Pagos v2',
      auth: { type: 'bearer', token: 't' },
    });

    expect(await getCollection(database, COLLECTION_ID)).toMatchObject({
      name: 'Pagos v2',
      auth: { type: 'bearer', token: 't' },
    });
    expect(await listCollections(database)).toHaveLength(1);
  });

  it('should_default_the_color_and_keep_the_one_that_is_set', async () => {
    expect(await getCollection(database, COLLECTION_ID)).toMatchObject({ color: 'siena' });

    await updateCollection(database, COLLECTION_ID, { color: CollectionColor.Salvia });

    expect(await getCollection(database, COLLECTION_ID)).toMatchObject({ color: 'salvia' });
  });

  it('should_queue_the_color_for_sync_when_it_changes', async () => {
    await updateCollection(database, COLLECTION_ID, { color: CollectionColor.Ultramar });

    const queued = await database.select<{ payload: string }>(
      "SELECT payload FROM outbox WHERE table_name = 'collections' AND row_id = ?",
      [COLLECTION_ID],
    );
    expect(JSON.parse(queued[0].payload)).toMatchObject({ color: 'ultramar' });
  });

  it('should_hide_the_collection_and_its_content_after_deleting_it', async () => {
    await createFolder(database, folder('f1'));
    await createEndpoint(database, endpoint('e1'));
    await createEnvironment(database, environment('qa'));
    await createVariable(database, variable('v1', 'a'));
    await putDraft(database, endpoint('e1'));

    await deleteCollection(database, COLLECTION_ID);

    expect(await listCollections(database)).toEqual([]);
    expect(await listFolders(database, COLLECTION_ID)).toEqual([]);
    expect(await listEndpoints(database, COLLECTION_ID)).toEqual([]);
    expect(await listEnvironments(database, COLLECTION_ID)).toEqual([]);
    expect(await listVariables(database, COLLECTION_ID)).toEqual([]);
    expect(await listDrafts(database, COLLECTION_ID)).toEqual([]);
  });
});

describe('folders', () => {
  it('should_delete_subfolders_and_their_endpoints', async () => {
    await createFolder(database, folder('root'));
    await createFolder(database, folder('child', 'root'));
    await createFolder(database, folder('other'));
    await createEndpoint(database, endpoint('in-child', { folderId: 'child' }));
    await createEndpoint(database, endpoint('in-other', { folderId: 'other' }));

    await deleteFolder(database, folder('root'));

    expect((await listFolders(database, COLLECTION_ID)).map((f) => f.id)).toEqual(['other']);
    expect((await listEndpoints(database, COLLECTION_ID)).map((e) => e.id)).toEqual(['in-other']);
  });

  it('should_refuse_to_move_a_folder_into_its_own_subfolder', async () => {
    await createFolder(database, folder('root'));
    await createFolder(database, folder('child', 'root'));

    await expect(moveFolder(database, folder('root'), 'child', 0)).rejects.toBeInstanceOf(
      LocalDataError,
    );
  });

  it('should_rename_and_move_a_folder', async () => {
    await createFolder(database, folder('a'));
    await createFolder(database, folder('b'));

    await renameFolder(database, 'a', 'Renamed');
    await moveFolder(database, folder('a'), 'b', 3);

    expect((await listFolders(database, COLLECTION_ID)).find((f) => f.id === 'a')).toMatchObject({
      name: 'Renamed',
      parentId: 'b',
      sortOrder: 3,
    });
  });
});

describe('endpoints', () => {
  it('should_round_trip_every_field', async () => {
    const original = endpoint('e1', { method: HttpMethod.Post, preScript: 'a', postScript: 'b' });

    await createEndpoint(database, original);

    expect(await getEndpoint(database, 'e1')).toEqual(original);
  });

  it('should_remove_the_draft_when_the_endpoint_is_saved', async () => {
    await createEndpoint(database, endpoint('e1'));
    await putDraft(database, endpoint('e1', { url: '/changed' }));

    await saveEndpoint(database, endpoint('e1', { url: '/changed' }));

    expect((await getEndpoint(database, 'e1'))?.url).toBe('/changed');
    expect(await listDrafts(database, COLLECTION_ID)).toEqual([]);
  });

  it('should_move_an_endpoint_between_folders', async () => {
    await createEndpoint(database, endpoint('e1'));

    await moveEndpoint(database, 'e1', 'f9', 4);

    expect(await getEndpoint(database, 'e1')).toMatchObject({ folderId: 'f9', sortOrder: 4 });
  });

  it('should_hide_a_deleted_endpoint_and_drop_its_draft', async () => {
    await createEndpoint(database, endpoint('e1'));
    await putDraft(database, endpoint('e1'));

    await deleteEndpoint(database, 'e1');

    expect(await getEndpoint(database, 'e1')).toBeNull();
    expect(await listDrafts(database, COLLECTION_ID)).toEqual([]);
  });
});

describe('drafts', () => {
  it('should_survive_reopening_and_keep_the_original_base_rev', async () => {
    await putDraft(database, endpoint('e1', { rev: 5, url: '/first' }));
    await putDraft(database, endpoint('e1', { rev: 9, url: '/second' }));

    const [draft] = await listDrafts(database, COLLECTION_ID);

    expect(draft.baseRev).toBe(5);
    expect(draft.endpoint.url).toBe('/second');
  });

  it('should_delete_a_draft', async () => {
    await putDraft(database, endpoint('e1'));

    await deleteDraft(database, 'e1');

    expect(await listDrafts(database, COLLECTION_ID)).toEqual([]);
  });
});

describe('environments', () => {
  it('should_create_the_environment_its_variables_and_the_rewritten_urls_together', async () => {
    await createEndpoint(database, endpoint('e1', { url: 'https://qa.api.com/v1/users' }));

    await createEnvironmentWithSetup(database, {
      environment: environment('qa', { baseUrl: 'https://qa.api.com/v1' }),
      variables: [variable('v1', 'host', { environmentId: 'qa' })],
      urlUpdates: [{ id: 'e1', url: '/users' }],
    });

    expect(await listEnvironments(database, COLLECTION_ID)).toHaveLength(1);
    expect(await listVariables(database, COLLECTION_ID)).toHaveLength(1);
    expect((await getEndpoint(database, 'e1'))?.url).toBe('/users');
  });

  it('should_normalize_the_base_url_and_store_empty_as_null', async () => {
    await createEnvironment(database, environment('qa', { baseUrl: ' https://qa.api.com/v1/ ' }));
    await createEnvironment(database, environment('dev', { baseUrl: '   ' }));

    const byId = Object.fromEntries(
      (await listEnvironments(database, COLLECTION_ID)).map((e) => [e.id, e]),
    );

    expect(byId.qa.baseUrl).toBe('https://qa.api.com/v1');
    expect(byId.dev.baseUrl).toBeNull();
  });

  it('should_keep_inherit_auth_as_null_and_store_own_auth', async () => {
    await createEnvironment(database, environment('qa'));
    await updateEnvironment(database, environment('qa', { auth: { type: 'none' } }));

    expect((await listEnvironments(database, COLLECTION_ID))[0].auth).toEqual({ type: 'none' });
  });

  it('should_store_and_update_the_color_of_an_environment', async () => {
    await createEnvironment(database, environment('qa'));
    expect((await listEnvironments(database, COLLECTION_ID))[0].color).toBe(
      DEFAULT_ENVIRONMENT_COLOR,
    );

    await updateEnvironment(database, environment('qa', { color: CollectionColor.Ultramar }));

    expect((await listEnvironments(database, COLLECTION_ID))[0].color).toBe(
      CollectionColor.Ultramar,
    );
  });

  it('should_delete_the_variables_of_a_deleted_environment', async () => {
    await createEnvironment(database, environment('qa'));
    await createVariable(database, variable('v1', 'host', { environmentId: 'qa' }));
    await createVariable(database, variable('v2', 'host'));

    await deleteEnvironment(database, 'qa');

    expect((await listVariables(database, COLLECTION_ID)).map((v) => v.id)).toEqual(['v2']);
  });
});

describe('variables', () => {
  it('should_mark_protected_variables_as_secret', async () => {
    await createVariable(database, variable('v1', 'pwd', { isProtected: true }));

    expect((await listVariables(database, COLLECTION_ID))[0]).toMatchObject({
      isSecret: true,
      isProtected: true,
    });
  });

  it('should_reject_a_duplicate_key_at_the_same_level', async () => {
    await createVariable(database, variable('v1', 'host'));

    await expect(createVariable(database, variable('v2', 'host'))).rejects.toThrow();
  });

  it('should_allow_the_same_key_in_collection_and_environment', async () => {
    await createVariable(database, variable('v1', 'host'));

    await createVariable(database, variable('v2', 'host', { environmentId: 'qa' }));

    expect(await listVariables(database, COLLECTION_ID)).toHaveLength(2);
  });

  it('should_allow_reusing_a_key_after_deleting_it', async () => {
    await createVariable(database, variable('v1', 'host'));
    await deleteVariable(database, 'v1');

    await createVariable(database, variable('v2', 'host'));

    expect((await listVariables(database, COLLECTION_ID)).map((v) => v.id)).toEqual(['v2']);
  });

  it('should_update_value_and_enabled_flag', async () => {
    await createVariable(database, variable('v1', 'host'));

    await updateVariable(database, variable('v1', 'host', { value: 'new', enabled: false }));

    expect((await listVariables(database, COLLECTION_ID))[0]).toMatchObject({
      value: 'new',
      enabled: false,
    });
  });
});

describe('custom variables', () => {
  const targets: CustomTarget[] = [
    { kind: 'all' },
    { kind: 'collection', collectionId: 'c1' },
    { kind: 'environment', collectionId: 'c1', environmentId: 'qa' },
  ];

  const custom = (id: string, key: string, list: CustomTarget[] = targets) => ({
    ...variable(id, key),
    targets: list,
  });

  it('should_round_trip_all_target_kinds', async () => {
    await createCustomVariable(database, custom('x1', 'token'));

    const [stored] = await listCustomVariables(database);

    expect(stored.targets).toEqual(targets);
  });

  it('should_replace_the_targets_on_update', async () => {
    await createCustomVariable(database, custom('x1', 'token'));

    await updateCustomVariable(database, {
      ...custom('x1', 'token', [targets[0]]),
      value: 'changed',
    });

    const [stored] = await listCustomVariables(database);
    expect(stored.value).toBe('changed');
    expect(stored.targets).toEqual([{ kind: 'all' }]);
  });

  it('should_delete_the_variable_with_its_targets', async () => {
    await createCustomVariable(database, custom('x1', 'token'));

    await deleteCustomVariable(database, 'x1');

    expect(await listCustomVariables(database)).toEqual([]);
  });
});

describe('ui state', () => {
  it('should_return_null_for_unknown_keys_and_overwrite_known_ones', async () => {
    expect(await getUiState(database, 'tabs')).toBeNull();

    await setUiState(database, 'tabs', { open: ['a'] });
    await setUiState(database, 'tabs', { open: ['a', 'b'] });

    expect(await getUiState(database, 'tabs')).toEqual({ open: ['a', 'b'] });
  });
});
