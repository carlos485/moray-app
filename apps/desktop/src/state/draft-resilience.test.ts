import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { SqlDatabase } from '../data/local/database';
import type { DraftRecord, EndpointRecord, FolderRecord } from '../data/local/records';
import { createMigratedDatabase } from '../test/memory-database';
import { DRAFT_WRITE_DELAY_MS } from './draft-writer';
import { overlayUnsavedDrafts, upsertDraft } from './draft-records';
import { endpointIdsInFolder, folderSubtreeIds } from './folder-tree';
import { createStores } from './stores';

const UNTITLED = 'Sin título';

/** Fails the first draft write after `arm()`, like a locked database would. */
function createFlakyDatabase(database: SqlDatabase) {
  let armed = false;
  const flaky: SqlDatabase = {
    select: (query, values) => database.select(query, values),
    transaction: (statements) => {
      const writesDraft = statements.some(({ query }) => query.includes('INSERT INTO drafts'));
      if (armed && writesDraft) {
        armed = false;
        return Promise.reject(new Error('database is locked'));
      }
      return database.transaction(statements);
    },
  };
  return { database: flaky, arm: () => void (armed = true) };
}

function endpointRecord(id: string, folderId: string | null = null): EndpointRecord {
  return {
    id,
    collectionId: 'c1',
    folderId,
    name: id,
    method: 'GET',
    url: '',
    params: [],
    headers: [],
    body: { type: 'none' },
    auth: { type: 'inherit' },
    preScript: '',
    postScript: '',
    sortOrder: 0,
    rev: 3,
  } as EndpointRecord;
}

function folderRecord(id: string, parentId: string | null): FolderRecord {
  return { id, collectionId: 'c1', parentId, name: id, sortOrder: 0 };
}

describe('draft records', () => {
  it('should_keep_the_base_revision_when_a_draft_is_edited_again', () => {
    const first = upsertDraft([], [endpointRecord('e1')], endpointRecord('e1'));

    const second = upsertDraft(first, [endpointRecord('e1')], {
      ...endpointRecord('e1'),
      url: '/x',
    });

    expect(second).toHaveLength(1);
    expect(second[0]).toMatchObject({ baseRev: 3, endpoint: { url: '/x' } });
  });

  it('should_prefer_unsaved_edits_over_the_drafts_read_from_the_database', () => {
    const stale: DraftRecord[] = upsertDraft([], [], { ...endpointRecord('e1'), url: '/old' });

    const merged = overlayUnsavedDrafts(stale, [], [{ ...endpointRecord('e1'), url: '/new' }]);

    expect(merged.map((draft) => draft.endpoint.url)).toEqual(['/new']);
  });

  it('should_add_unsaved_edits_that_the_database_does_not_know_yet', () => {
    const merged = overlayUnsavedDrafts([], [], [endpointRecord('e1')]);

    expect(merged.map((draft) => draft.endpointId)).toEqual(['e1']);
  });
});

describe('folder tree', () => {
  const folders = [folderRecord('a', null), folderRecord('b', 'a'), folderRecord('c', null)];

  it('should_include_nested_folders_in_the_subtree', () => {
    expect(folderSubtreeIds(folders, 'a').sort()).toEqual(['a', 'b']);
  });

  it('should_list_endpoints_of_the_folder_and_of_nested_folders', () => {
    const endpoints = [
      endpointRecord('e1', 'a'),
      endpointRecord('e2', 'b'),
      endpointRecord('e3', 'c'),
      endpointRecord('e4', null),
    ];

    expect(endpointIdsInFolder(folders, endpoints, 'a').sort()).toEqual(['e1', 'e2']);
  });
});

describe('draft persistence failures', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  async function createEditableStores() {
    const flaky = createFlakyDatabase(await createMigratedDatabase());
    const stores = await createStores(flaky.database);
    const collectionId = await stores.data.getState().createCollection('Pagos');
    const endpointId = await stores.data
      .getState()
      .createEndpointDraft(collectionId, null, UNTITLED);
    const { endpoint } = stores.data.getState().contents[collectionId].drafts[0];
    return { ...stores, ...flaky, collectionId, endpointId, endpoint };
  }

  it('should_keep_the_edit_and_still_load_content_when_a_draft_write_fails', async () => {
    const { data, arm, collectionId, endpoint } = await createEditableStores();
    data.getState().editEndpoint({ ...endpoint, url: '/users' });
    arm();

    const content = await data.getState().loadContent(collectionId);

    expect(content.drafts[0].endpoint.url).toBe('/users');
  });

  it('should_retry_the_failed_write_on_the_next_load', async () => {
    const { data, database, arm, collectionId, endpoint } = await createEditableStores();
    data.getState().editEndpoint({ ...endpoint, url: '/users' });
    arm();
    await data.getState().loadContent(collectionId);

    await data.getState().loadContent(collectionId);

    const rows = await database.select<{ payload: string }>('SELECT payload FROM drafts');
    expect(rows.map((row) => JSON.parse(row.payload).url)).toEqual(['/users']);
  });

  it('should_not_resurrect_a_draft_when_its_folder_is_deleted_before_the_debounce_fires', async () => {
    const { data, database, collectionId } = await createEditableStores();
    await data.getState().createFolder(collectionId, null, 'Usuarios');
    const folder = data.getState().contents[collectionId].folders[0];
    const endpointId = await data.getState().createEndpointDraft(collectionId, folder.id, UNTITLED);
    await data.getState().saveDrafts(collectionId, [endpointId]);
    const saved = data.getState().contents[collectionId].endpoints[0];
    data.getState().editEndpoint({ ...saved, url: '/edited' });

    await data.getState().deleteFolder(folder);
    await vi.advanceTimersByTimeAsync(DRAFT_WRITE_DELAY_MS);

    expect(
      await database.select('SELECT endpoint_id FROM drafts WHERE endpoint_id = ?', [endpointId]),
    ).toEqual([]);
  });

  it('should_keep_what_the_user_typed_when_content_is_reloaded_during_an_edit', async () => {
    const { data, collectionId, endpoint } = await createEditableStores();
    const reloading = data.getState().loadContent(collectionId);

    data.getState().editEndpoint({ ...endpoint, url: '/typed-while-loading' });
    await reloading;

    const [draft] = data.getState().contents[collectionId].drafts;
    expect(draft.endpoint.url).toBe('/typed-while-loading');
  });
});

describe('environment order', () => {
  it('should_give_new_environments_a_unique_position_after_one_is_deleted', async () => {
    const stores = await createStores(await createMigratedDatabase());
    const collectionId = await stores.data.getState().createCollection('Pagos');
    for (const name of ['a', 'b', 'c']) {
      await stores.data.getState().createEnvironment(collectionId, name);
    }
    const [first] = stores.data.getState().contents[collectionId].environments;

    await stores.data.getState().deleteEnvironment(first);
    await stores.data.getState().createEnvironment(collectionId, 'd');

    const { environments } = stores.data.getState().contents[collectionId];
    expect(environments.map((item) => item.name)).toEqual(['b', 'c', 'd']);
    expect(environments.map((item) => item.sortOrder)).toEqual([0, 1, 2]);
  });
});
