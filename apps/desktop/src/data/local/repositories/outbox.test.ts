import { DEFAULT_ENVIRONMENT_COLOR } from '../../../core/collections/collection-color';
import { beforeEach, describe, expect, it } from 'vitest';
import { HttpMethod } from '../../../core/model';
import { createMemoryDatabase, createMigratedDatabase } from '../../../test/memory-database';
import type { SqlDatabase } from '../database';
import { initialMigration } from '../migrations/001-initial';
import { migrate } from '../migrator';
import { syncMigration } from '../migrations/002-sync';
import type { EndpointRecord, FolderRecord, VariableRecord } from '../records';
import { createCollection, deleteCollection, updateCollection } from './collections';
import { createCustomVariable, deleteCustomVariable } from './custom-variables';
import { putDraft } from './drafts';
import { createEndpoint, deleteEndpoint, saveEndpoint } from './endpoints';
import { createEnvironment } from './environments';
import { createFolder, moveFolder, renameFolder } from './folders';
import { beginRemoteApply, countOutbox, endRemoteApply, listOutbox } from './outbox';
import { createVariable, updateVariable } from './variables';

const COLLECTION_ID = 'c1';

const endpoint = (overrides: Partial<EndpointRecord> = {}): EndpointRecord => ({
  id: 'e1',
  collectionId: COLLECTION_ID,
  folderId: null,
  name: 'List',
  method: HttpMethod.Get,
  url: '/items',
  params: [{ key: 'page', value: '1', enabled: true }],
  headers: [],
  body: { type: 'none' },
  auth: { type: 'inherit' },
  preScript: '',
  postScript: '',
  sortOrder: 0,
  rev: 0,
  ...overrides,
});

const folder = (id: string, parentId: string | null = null): FolderRecord => ({
  id,
  collectionId: COLLECTION_ID,
  parentId,
  name: id,
  sortOrder: 0,
});

const variable = (overrides: Partial<VariableRecord> = {}): VariableRecord => ({
  id: 'v1',
  collectionId: COLLECTION_ID,
  environmentId: null,
  key: 'host',
  value: 'x',
  isSecret: false,
  isProtected: false,
  enabled: true,
  ...overrides,
});

describe('outbox', () => {
  let database: SqlDatabase;

  beforeEach(async () => {
    database = await createMigratedDatabase();
    await createCollection(database, { id: COLLECTION_ID, name: 'Pagos' });
  });

  it('should_queue_an_upsert_with_the_full_payload_when_a_row_is_created', async () => {
    await createEndpoint(database, endpoint());

    const entries = await listOutbox(database);

    expect(entries.map((entry) => [entry.tableName, entry.rowId, entry.operation])).toEqual([
      ['collections', COLLECTION_ID, 'upsert'],
      ['endpoints', 'e1', 'upsert'],
    ]);
    expect(entries[1].payload).toMatchObject({
      id: 'e1',
      collection_id: COLLECTION_ID,
      name: 'List',
      params: [{ key: 'page', value: '1', enabled: true }],
      body: { type: 'none' },
      auth: { type: 'inherit' },
    });
    expect(entries[1].baseRev).toBe(0);
  });

  it('should_collapse_repeated_edits_into_one_entry_that_keeps_the_first_base_rev', async () => {
    await createEndpoint(database, endpoint());
    await database.transaction([
      { query: 'UPDATE endpoints SET rev = 7 WHERE id = ?', values: ['e1'] },
    ]);
    await database.transaction([{ query: 'DELETE FROM outbox' }]);

    await saveEndpoint(database, endpoint({ name: 'First edit' }));
    await saveEndpoint(database, endpoint({ name: 'Second edit' }));

    const entries = await listOutbox(database);
    expect(entries).toHaveLength(1);
    expect(entries[0]).toMatchObject({ baseRev: 7, operation: 'upsert' });
    expect(entries[0].payload).toMatchObject({ name: 'Second edit' });
  });

  it('should_move_an_edited_row_to_the_end_so_parents_stay_ahead_of_children', async () => {
    await createFolder(database, folder('child'));
    await createFolder(database, folder('parent'));

    await moveFolder(database, folder('child'), 'parent', 0);

    const folders = (await listOutbox(database)).filter((entry) => entry.tableName === 'folders');
    expect(folders.map((entry) => entry.rowId)).toEqual(['parent', 'child']);
  });

  it('should_queue_a_delete_when_a_row_is_logically_deleted', async () => {
    await createEndpoint(database, endpoint());

    await deleteEndpoint(database, 'e1');

    const entry = (await listOutbox(database)).find((candidate) => candidate.rowId === 'e1');
    expect(entry).toMatchObject({ operation: 'delete' });
    expect(entry?.payload.deleted_at).toEqual(expect.any(String));
  });

  it('should_queue_every_row_removed_with_a_collection', async () => {
    await createEndpoint(database, endpoint());
    await createFolder(database, folder('f1'));
    await createEnvironment(database, {
      id: 'env1',
      collectionId: COLLECTION_ID,
      name: 'Prod',
      baseUrl: null,
      color: DEFAULT_ENVIRONMENT_COLOR,
      auth: null,
      sortOrder: 0,
    });
    await createVariable(database, variable());

    await deleteCollection(database, COLLECTION_ID);

    const entries = await listOutbox(database);
    expect(entries).toHaveLength(5);
    expect(entries.every((entry) => entry.operation === 'delete')).toBe(true);
  });

  it('should_queue_collection_edits', async () => {
    await updateCollection(database, COLLECTION_ID, { name: 'Renamed' });

    const entries = await listOutbox(database);
    expect(entries).toHaveLength(1);
    expect(entries[0].payload).toMatchObject({ name: 'Renamed' });
  });

  it('should_queue_custom_variables_with_their_targets', async () => {
    await createCustomVariable(database, {
      id: 'cv1',
      key: 'token',
      value: 'abc',
      isSecret: true,
      isProtected: false,
      enabled: true,
      targets: [{ kind: 'collection', collectionId: COLLECTION_ID }],
    });

    const tables = (await listOutbox(database)).map((entry) => entry.tableName);
    expect(tables).toEqual(['collections', 'custom_variables', 'custom_variable_targets']);

    await deleteCustomVariable(database, 'cv1');
    const deletes = (await listOutbox(database)).filter((entry) => entry.operation === 'delete');
    expect(deletes.map((entry) => entry.tableName).sort()).toEqual([
      'custom_variable_targets',
      'custom_variables',
    ]);
  });

  it('should_not_queue_drafts_or_ui_state', async () => {
    await createEndpoint(database, endpoint());
    const before = await countOutbox(database);

    await putDraft(database, endpoint({ name: 'Draft' }));
    await database.transaction([
      { query: "INSERT INTO ui_state (key, value) VALUES ('workspace', '{}')" },
    ]);

    expect(await countOutbox(database)).toBe(before);
  });

  it('should_stay_quiet_while_server_data_is_being_applied', async () => {
    await createEndpoint(database, endpoint());
    await database.transaction([{ query: 'DELETE FROM outbox' }]);

    await database.transaction([
      beginRemoteApply(),
      {
        query: 'UPDATE endpoints SET rev = 12, name = ? WHERE id = ?',
        values: ['From server', 'e1'],
      },
      {
        query: `INSERT INTO folders (id, collection_id, name, updated_at, rev) VALUES ('f9', ?, 'Remote', ?, 3)`,
        values: [COLLECTION_ID, new Date().toISOString()],
      },
      endRemoteApply(),
    ]);

    expect(await countOutbox(database)).toBe(0);

    await renameFolder(database, 'f9', 'Local edit');
    expect(await countOutbox(database)).toBe(1);
  });

  it('should_leave_no_entry_behind_when_the_write_fails_and_rolls_back', async () => {
    await createVariable(database, variable());
    await database.transaction([{ query: 'DELETE FROM outbox' }]);

    await expect(createVariable(database, variable({ id: 'v2' }))).rejects.toThrow();

    expect(await countOutbox(database)).toBe(0);
  });

  it('should_keep_the_rev_of_the_row_as_base_when_editing_after_a_sync', async () => {
    await createVariable(database, variable());
    await database.transaction([
      beginRemoteApply(),
      { query: 'UPDATE variables SET rev = 40 WHERE id = ?', values: ['v1'] },
      { query: 'DELETE FROM outbox' },
      endRemoteApply(),
    ]);

    await updateVariable(database, variable({ value: 'y' }));

    expect((await listOutbox(database))[0]).toMatchObject({ rowId: 'v1', baseRev: 40 });
  });
});

describe('migration 2 on a database that already has data', () => {
  it('should_queue_existing_rows_parents_first_and_skip_deleted_ones', async () => {
    const database = createMemoryDatabase();
    await migrate(database, [initialMigration]);
    const now = new Date().toISOString();
    const insert = (query: string, values: (string | null)[]) =>
      database.transaction([{ query, values }]);
    await insert(
      `INSERT INTO collections (id, name, auth, updated_at) VALUES ('c1', 'Old', '{"type":"none"}', ?)`,
      [now],
    );
    // The child folder was created first and moved under a folder created later.
    await insert(
      `INSERT INTO folders (id, collection_id, parent_id, name, updated_at) VALUES ('child', 'c1', 'parent', 'Child', ?)`,
      [now],
    );
    await insert(
      `INSERT INTO folders (id, collection_id, parent_id, name, updated_at) VALUES ('parent', 'c1', NULL, 'Parent', ?)`,
      [now],
    );
    await insert(
      `INSERT INTO endpoints (id, collection_id, name, method, url, params, headers, body, auth, updated_at)
       VALUES ('e1', 'c1', 'E', 'GET', '/', '[]', '[]', '{"type":"none"}', '{"type":"inherit"}', ?)`,
      [now],
    );
    await insert(
      `INSERT INTO endpoints (id, collection_id, name, method, url, params, headers, body, auth, updated_at, deleted_at)
       VALUES ('gone', 'c1', 'G', 'GET', '/', '[]', '[]', '{"type":"none"}', '{"type":"inherit"}', ?, ?)`,
      [now, now],
    );

    const applied = await migrate(database);

    expect(applied).toEqual([2, 3, 4, 5, 6, 7]);
    const entries = await listOutbox(database);
    expect(entries.map((entry) => entry.rowId)).toEqual(['c1', 'parent', 'child', 'e1']);
    expect(entries.every((entry) => entry.operation === 'upsert' && entry.baseRev === 0)).toBe(
      true,
    );
    expect(entries[2].payload).toMatchObject({ parent_id: 'parent' });
  });
});

describe('secret values in the outbox', () => {
  let database: SqlDatabase;

  const secretEntries = async () =>
    (await listOutbox(database)).filter((entry) => entry.tableName === 'user_secret_values');

  beforeEach(async () => {
    database = await createMigratedDatabase();
    await createCollection(database, { id: COLLECTION_ID, name: 'Pagos' });
  });

  it('should_queue_the_value_apart_from_the_shared_row_when_a_secret_is_created', async () => {
    await createVariable(database, variable({ key: 'token', value: 'hunter2', isSecret: true }));

    const [entry] = await secretEntries();

    expect(entry).toMatchObject({ rowId: 'v1', operation: 'upsert', baseRev: 0 });
    expect(entry.payload).toEqual({ value: 'hunter2', value_ciphertext: null, nonce: null });
  });

  it('should_not_queue_a_secret_entry_for_a_plain_variable_or_an_empty_secret', async () => {
    await createVariable(database, variable({ id: 'plain', value: 'x' }));
    await createVariable(database, variable({ id: 'empty', key: 'e', value: '', isSecret: true }));

    expect(await secretEntries()).toEqual([]);
  });

  it('should_queue_again_only_when_the_value_changes', async () => {
    await createVariable(database, variable({ key: 'token', value: 'a', isSecret: true }));
    await database.transaction([{ query: 'DELETE FROM outbox' }]);

    await updateVariable(database, variable({ key: 'renamed', value: 'a', isSecret: true }));
    expect(await secretEntries()).toEqual([]);

    await updateVariable(database, variable({ key: 'renamed', value: 'b', isSecret: true }));
    expect((await secretEntries())[0].payload).toEqual({
      value: 'b',
      value_ciphertext: null,
      nonce: null,
    });
  });

  it('should_queue_the_value_when_a_plain_variable_becomes_secret', async () => {
    await createVariable(database, variable({ value: 'x' }));

    await updateVariable(database, variable({ value: 'x', isSecret: true }));

    expect((await secretEntries())[0].payload).toEqual({
      value: 'x',
      value_ciphertext: null,
      nonce: null,
    });
  });

  it('should_collapse_repeated_edits_and_keep_the_rev_they_were_based_on', async () => {
    await createVariable(database, variable({ value: 'a', isSecret: true }));
    await database.transaction([
      beginRemoteApply(),
      { query: 'UPDATE variables SET secret_rev = 6 WHERE id = ?', values: ['v1'] },
      { query: "DELETE FROM outbox WHERE table_name = 'user_secret_values'" },
      endRemoteApply(),
    ]);

    await updateVariable(database, variable({ value: 'b', isSecret: true }));
    await updateVariable(database, variable({ value: 'c', isSecret: true }));

    const entries = await secretEntries();
    expect(entries).toHaveLength(1);
    expect(entries[0]).toMatchObject({ baseRev: 6, payload: { value: 'c' } });
  });

  it('should_stay_quiet_while_server_data_is_being_applied', async () => {
    await createVariable(database, variable({ value: 'a', isSecret: true }));
    await database.transaction([{ query: 'DELETE FROM outbox' }]);

    await database.transaction([
      beginRemoteApply(),
      {
        query: "UPDATE variables SET value = 'from server', secret_rev = 3 WHERE id = ?",
        values: ['v1'],
      },
      endRemoteApply(),
    ]);

    expect(await countOutbox(database)).toBe(0);
  });

  it('should_queue_only_the_sealed_value_when_a_protected_variable_is_created', async () => {
    const sealed = { ciphertext: 'Y2lwaGVy', nonce: 'bm9uY2U=' };

    await createVariable(
      database,
      variable({ key: 'api_key', value: 'never stored', isProtected: true, sealed }),
    );

    const [entry] = await secretEntries();
    expect(entry.payload).toEqual({
      value: null,
      value_ciphertext: sealed.ciphertext,
      nonce: sealed.nonce,
    });
    const [row] = await database.select<{ value: string }>('SELECT value FROM variables');
    expect(row.value).toBe('');
  });

  it('should_clear_the_server_ciphertext_when_a_protected_variable_becomes_plain', async () => {
    const sealed = { ciphertext: 'Y2lwaGVy', nonce: 'bm9uY2U=' };
    await createVariable(database, variable({ isProtected: true, sealed }));
    await database.transaction([{ query: 'DELETE FROM outbox' }]);

    await updateVariable(database, variable({ value: 'plain now', isSecret: true }));

    const [entry] = await secretEntries();
    expect(entry.payload).toEqual({ value: 'plain now', value_ciphertext: null, nonce: null });
  });

  it('should_queue_the_ciphertext_of_a_protected_custom_variable_in_its_own_row', async () => {
    const sealed = { ciphertext: 'Y2lwaGVy', nonce: 'bm9uY2U=' };

    await createCustomVariable(database, {
      id: 'cv1',
      key: 'pwd',
      value: 'never stored',
      isSecret: true,
      isProtected: true,
      sealed,
      enabled: true,
      targets: [{ kind: 'all' }],
    });

    const entry = (await listOutbox(database)).find((candidate) => candidate.rowId === 'cv1');
    expect(entry?.payload).toMatchObject({
      value: '',
      value_ciphertext: sealed.ciphertext,
      nonce: sealed.nonce,
      is_protected: 1,
    });
  });

  it('should_queue_secrets_that_existed_before_this_migration', async () => {
    const legacy = createMemoryDatabase();
    await migrate(legacy, [initialMigration, syncMigration]);
    const now = new Date().toISOString();
    await legacy.transaction([
      {
        query: `INSERT INTO collections (id, name, auth, updated_at) VALUES ('c1', 'Old', '{"type":"none"}', ?)`,
        values: [now],
      },
      {
        query: `INSERT INTO variables (id, collection_id, key, value, is_secret, updated_at) VALUES ('s1', 'c1', 'k', 'secret', 1, ?)`,
        values: [now],
      },
      {
        query: `INSERT INTO variables (id, collection_id, key, value, is_secret, updated_at) VALUES ('p1', 'c1', 'p', 'plain', 0, ?)`,
        values: [now],
      },
    ]);

    await migrate(legacy);

    const entries = (await listOutbox(legacy)).filter(
      (entry) => entry.tableName === 'user_secret_values',
    );
    expect(entries.map((entry) => [entry.rowId, entry.payload])).toEqual([
      ['s1', { value: 'secret' }],
    ]);
  });
});
