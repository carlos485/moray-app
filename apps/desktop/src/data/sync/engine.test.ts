import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { HttpMethod } from '../../core/model';
import type { Row } from '../../core/sync/types';
import { base64ToByteaHex } from '../../core/vault/bytea';
import { FakeSyncServer } from '../../test/fake-sync-server';
import { createFakeNetwork, type FakeNetwork } from '../../test/fake-network';
import { createMigratedDatabase } from '../../test/memory-database';
import type { SqlDatabase } from '../local/database';
import { createCollection, listCollections } from '../local/repositories/collections';
import {
  deleteEndpoint,
  createEndpoint,
  listEndpoints,
  saveEndpoint,
} from '../local/repositories/endpoints';
import { createFolder, listFolders, renameFolder } from '../local/repositories/folders';
import { countOutbox, listOutbox } from '../local/repositories/outbox';
import { createVariable, listVariables, updateVariable } from '../local/repositories/variables';
import type { EndpointRecord, VariableRecord } from '../local/records';
import { observeWrites } from '../local/observable-database';
import { listConflicts, resolveKeepMine, resolveSaveAsCopy, resolveUseServer } from './conflicts';
import { createSyncEngine, type SyncEngine } from './engine';

const COLLECTION_ID = '10000000-0000-0000-0000-000000000001';
const ENDPOINT_ID = '40000000-0000-0000-0000-000000000001';
const FOLDER_ID = '20000000-0000-0000-0000-000000000001';
const VARIABLE_ID = '50000000-0000-0000-0000-000000000001';
const SERVER_NOW = '2026-01-01T00:00:00.000Z';

const endpoint = (overrides: Partial<EndpointRecord> = {}): EndpointRecord => ({
  id: ENDPOINT_ID,
  collectionId: COLLECTION_ID,
  folderId: null,
  name: 'List',
  method: HttpMethod.Get,
  url: '/items',
  params: [],
  headers: [],
  body: { type: 'none' },
  auth: { type: 'inherit' },
  preScript: '',
  postScript: '',
  sortOrder: 0,
  rev: 0,
  ...overrides,
});

const variable = (overrides: Partial<VariableRecord> = {}): VariableRecord => ({
  id: VARIABLE_ID,
  collectionId: COLLECTION_ID,
  environmentId: null,
  key: 'host',
  value: 'x',
  isSecret: false,
  isProtected: false,
  enabled: true,
  ...overrides,
});

const serverCollection = (overrides: Row = {}): Row => ({
  id: COLLECTION_ID,
  owner_id: 'owner',
  name: 'Pagos',
  description: '',
  color: 'siena',
  auth: { type: 'none' },
  updated_at: SERVER_NOW,
  updated_by: 'owner',
  ...overrides,
});

const serverEndpoint = (overrides: Row = {}): Row => ({
  id: ENDPOINT_ID,
  collection_id: COLLECTION_ID,
  folder_id: null,
  name: 'List',
  method: 'GET',
  url: '/items',
  params: [],
  headers: [],
  body: { type: 'none' },
  auth: { type: 'inherit' },
  pre_script: '',
  post_script: '',
  sort_order: 0,
  updated_at: SERVER_NOW,
  updated_by: 'owner',
  ...overrides,
});

describe('sync engine', () => {
  let database: SqlDatabase;
  let server: FakeSyncServer;
  let network: FakeNetwork;
  let engine: SyncEngine;
  let clock: Date;

  const newEngine = () => createSyncEngine({ database, remote: server, network, now: () => clock });

  const localEndpointName = async () =>
    (await listEndpoints(database, COLLECTION_ID)).find((row) => row.id === ENDPOINT_ID)?.name;

  const localRev = async (table: string, id: string) =>
    (await database.select<{ rev: number }>(`SELECT rev FROM ${table} WHERE id = ?`, [id]))[0]?.rev;

  /** A collection with one endpoint, created locally and already pushed. */
  async function syncedEndpoint() {
    await createCollection(database, { id: COLLECTION_ID, name: 'Pagos' });
    await createEndpoint(database, endpoint());
    await engine.syncNow();
  }

  beforeEach(async () => {
    database = await createMigratedDatabase();
    server = new FakeSyncServer();
    network = createFakeNetwork();
    clock = new Date('2026-06-01T10:00:00.000Z');
    engine = newEngine();
  });

  afterEach(() => {
    engine.stop();
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  describe('push', () => {
    it('should_push_new_local_rows_and_record_the_revs_the_server_assigned', async () => {
      await syncedEndpoint();

      expect(server.row('endpoints', ENDPOINT_ID)).toMatchObject({ name: 'List' });
      expect(await localRev('endpoints', ENDPOINT_ID)).toBe(
        server.row('endpoints', ENDPOINT_ID)?.rev,
      );
      expect(await countOutbox(database)).toBe(0);
      expect(engine.state.getState()).toMatchObject({
        online: true,
        pendingCount: 0,
        lastError: null,
      });
      expect(engine.state.getState().lastSyncedAt).not.toBeNull();
    });

    it('should_push_a_folder_before_the_endpoint_inside_it', async () => {
      await createCollection(database, { id: COLLECTION_ID, name: 'Pagos' });
      await createFolder(database, {
        id: FOLDER_ID,
        collectionId: COLLECTION_ID,
        parentId: null,
        name: 'Billing',
        sortOrder: 0,
      });
      await createEndpoint(database, endpoint({ folderId: FOLDER_ID }));

      await engine.syncNow();

      expect(server.pushCalls[0].map((change) => change.table)).toEqual([
        'collections',
        'folders',
        'endpoints',
      ]);
    });

    it('should_keep_edits_queued_while_offline_and_push_them_when_the_connection_returns', async () => {
      network.set(false);
      engine.start();
      await createCollection(database, { id: COLLECTION_ID, name: 'Pagos' });
      await engine.syncNow();

      expect(server.row('collections', COLLECTION_ID)).toBeUndefined();
      expect(engine.state.getState()).toMatchObject({ online: false, pendingCount: 1 });

      network.set(true);

      await vi.waitFor(() => expect(server.row('collections', COLLECTION_ID)).toBeDefined());
      await vi.waitFor(() => expect(engine.state.getState().pendingCount).toBe(0));
    });

    it('should_flag_the_device_offline_when_the_server_cannot_be_reached', async () => {
      await createCollection(database, { id: COLLECTION_ID, name: 'Pagos' });
      server.offline = true;

      await engine.syncNow();

      expect(engine.state.getState()).toMatchObject({
        online: false,
        pendingCount: 1,
        lastError: null,
      });
    });

    it('should_propagate_logical_deletes', async () => {
      await syncedEndpoint();

      await deleteEndpoint(database, ENDPOINT_ID);
      await engine.syncNow();

      expect(server.row('endpoints', ENDPOINT_ID)?.deleted_at).not.toBeNull();
    });

    it('should_keep_a_newer_edit_made_during_the_push_and_rebase_it_on_the_new_rev', async () => {
      await syncedEndpoint();
      await saveEndpoint(database, endpoint({ name: 'First' }));
      const realPush = server.push.bind(server);
      vi.spyOn(server, 'push').mockImplementationOnce(async (changes) => {
        await saveEndpoint(database, endpoint({ name: 'Second' }));
        return realPush(changes);
      });

      await engine.syncNow();

      expect(server.row('endpoints', ENDPOINT_ID)?.name).toBe('Second');
      expect(await countOutbox(database)).toBe(0);
    });

    it('should_back_off_after_a_rejected_change_and_retry_when_it_is_due', async () => {
      await createCollection(database, { id: COLLECTION_ID, name: 'Pagos' });
      const realPush = server.push.bind(server);
      const pushSpy = vi
        .spyOn(server, 'push')
        .mockResolvedValueOnce([
          { table: 'collections', id: COLLECTION_ID, status: 'invalid', detail: 'boom' },
        ])
        .mockImplementation(realPush);

      await engine.syncNow();
      const [entry] = await listOutbox(database);
      expect(entry).toMatchObject({ attempts: 1, lastError: 'boom' });
      expect(entry.retryAt).not.toBeNull();

      await engine.syncNow();
      expect(pushSpy).toHaveBeenCalledTimes(1);

      clock = new Date(clock.getTime() + 2_000);
      await engine.syncNow();
      expect(pushSpy).toHaveBeenCalledTimes(2);
      expect(server.row('collections', COLLECTION_ID)).toBeDefined();
      expect(await countOutbox(database)).toBe(0);
    });

    it('should_recognise_its_own_change_when_the_server_reply_was_lost', async () => {
      await createCollection(database, { id: COLLECTION_ID, name: 'Pagos' });
      server.loseNextPushReply = true;
      await engine.syncNow();
      expect(await countOutbox(database)).toBe(1);

      await engine.syncNow();

      expect(await countOutbox(database)).toBe(0);
      expect(await localRev('collections', COLLECTION_ID)).toBe(
        server.row('collections', COLLECTION_ID)?.rev,
      );
      expect(await listConflicts(database)).toEqual([]);
    });
  });

  describe('pull', () => {
    it('should_apply_what_another_device_created_without_queueing_it_back', async () => {
      server.serverInsert('collections', serverCollection());
      server.serverInsert('endpoints', serverEndpoint());

      await engine.syncNow();

      expect((await listCollections(database)).map((row) => row.name)).toEqual(['Pagos']);
      expect(await localEndpointName()).toBe('List');
      expect(await countOutbox(database)).toBe(0);
      expect(server.pushCalls).toEqual([]);
    });

    it('should_page_through_a_large_pull', async () => {
      server.serverInsert('collections', serverCollection());
      for (let index = 0; index < 1_100; index += 1) {
        server.serverInsert(
          'endpoints',
          serverEndpoint({
            id: `40000000-0000-0000-0000-${String(index).padStart(12, '0')}`,
            name: `E${index}`,
          }),
        );
      }

      await engine.syncNow();

      expect(await listEndpoints(database, COLLECTION_ID)).toHaveLength(1_100);
    });

    it('should_apply_deletes_made_on_another_device', async () => {
      await syncedEndpoint();

      server.serverEdit('endpoints', ENDPOINT_ID, { deleted_at: SERVER_NOW });
      await engine.syncNow();

      expect(await listEndpoints(database, COLLECTION_ID)).toEqual([]);
    });

    it('should_remove_a_collection_the_user_no_longer_has_access_to', async () => {
      await syncedEndpoint();

      server.revoke(COLLECTION_ID);
      await engine.syncNow();

      expect(await listCollections(database)).toEqual([]);
      expect(await listEndpoints(database, COLLECTION_ID)).toEqual([]);
      expect(await countOutbox(database)).toBe(0);
    });

    it('should_repair_a_row_the_incremental_pull_missed_on_the_next_start', async () => {
      server.serverInsert('collections', serverCollection());
      await engine.syncNow();
      server.serverInsert('endpoints', serverEndpoint());
      server.forceRev('endpoints', ENDPOINT_ID, 1);
      await engine.syncNow();
      expect(await localEndpointName()).toBeUndefined();

      await newEngine().syncNow();

      expect(await localEndpointName()).toBe('List');
    });
  });

  describe('secret variables', () => {
    const secretVariable = (value: string) => variable({ key: 'token', value, isSecret: true });

    async function secondComputer() {
      const otherDatabase = await createMigratedDatabase();
      const otherEngine = createSyncEngine({
        database: otherDatabase,
        remote: server,
        network: createFakeNetwork(),
        now: () => clock,
      });
      return { otherDatabase, otherEngine };
    }

    const valueOn = async (db: SqlDatabase) => (await listVariables(db, COLLECTION_ID))[0]?.value;

    async function syncedSecret(value = 'hunter2') {
      await createCollection(database, { id: COLLECTION_ID, name: 'Pagos' });
      await createVariable(database, secretVariable(value));
      await engine.syncNow();
    }

    it('should_send_the_value_in_its_own_change_and_keep_the_shared_row_blank', async () => {
      await syncedSecret();

      const sent = server.pushCalls.flat();
      expect(sent.find((change) => change.table === 'variables')?.data).toMatchObject({
        value: '',
        is_secret: true,
      });
      expect(sent.find((change) => change.table === 'user_secret_values')).toMatchObject({
        id: VARIABLE_ID,
        data: { value: 'hunter2' },
      });
      expect(server.row('variables', VARIABLE_ID)).toMatchObject({ value: '' });
      expect(server.row('user_secret_values', VARIABLE_ID)).toMatchObject({ value: 'hunter2' });
      expect(await countOutbox(database)).toBe(0);
    });

    describe('protected values', () => {
      const SEALED = { ciphertext: btoa('sealed-bytes'), nonce: btoa('nonce-bytes') };
      const protectedVariable = () =>
        variable({ key: 'api_key', value: '', isProtected: true, sealed: SEALED });

      async function syncedProtected() {
        await createCollection(database, { id: COLLECTION_ID, name: 'Pagos' });
        await createVariable(database, protectedVariable());
        await engine.syncNow();
      }

      it('should_send_only_the_ciphertext_as_bytea_and_never_plaintext', async () => {
        await syncedProtected();

        const sent = server.pushCalls.flat();
        expect(sent.find((change) => change.table === 'user_secret_values')?.data).toEqual({
          value: null,
          value_ciphertext: base64ToByteaHex(SEALED.ciphertext),
          nonce: base64ToByteaHex(SEALED.nonce),
        });
        expect(JSON.stringify(sent)).not.toContain('hunter2');
      });

      it('should_deliver_the_ciphertext_to_a_second_computer_as_base64', async () => {
        await syncedProtected();
        const { otherDatabase, otherEngine } = await secondComputer();

        await otherEngine.syncNow();

        expect((await listVariables(otherDatabase, COLLECTION_ID))[0]).toMatchObject({
          isProtected: true,
          value: '',
          sealed: SEALED,
        });
        expect(await countOutbox(otherDatabase)).toBe(0);
      });
    });

    it('should_keep_this_computers_value_when_another_device_renames_the_variable', async () => {
      await syncedSecret();

      server.serverEdit('variables', VARIABLE_ID, { key: 'renamed' });
      await engine.syncNow();

      expect((await listVariables(database, COLLECTION_ID))[0]).toMatchObject({
        key: 'renamed',
        value: 'hunter2',
      });
    });

    it('should_deliver_the_secret_to_a_second_computer', async () => {
      await syncedSecret();
      const { otherDatabase, otherEngine } = await secondComputer();

      await otherEngine.syncNow();

      expect(await valueOn(otherDatabase)).toBe('hunter2');
      expect(await countOutbox(otherDatabase)).toBe(0);
    });

    it('should_carry_an_edit_made_on_the_second_computer_back', async () => {
      await syncedSecret();
      const { otherDatabase, otherEngine } = await secondComputer();
      await otherEngine.syncNow();

      await updateVariable(otherDatabase, secretVariable('rotated'));
      await otherEngine.syncNow();
      await engine.syncNow();

      expect(await valueOn(database)).toBe('rotated');
      expect(server.row('user_secret_values', VARIABLE_ID)).toMatchObject({ value: 'rotated' });
    });

    it('should_let_the_server_win_without_a_notice_when_both_computers_edit_it', async () => {
      await syncedSecret();
      const { otherDatabase, otherEngine } = await secondComputer();
      await otherEngine.syncNow();
      await updateVariable(otherDatabase, secretVariable('from B'));
      await otherEngine.syncNow();
      await updateVariable(database, secretVariable('from A'));

      await engine.syncNow();

      expect(await valueOn(database)).toBe('from B');
      expect(await listConflicts(database)).toEqual([]);
      expect(await countOutbox(database)).toBe(0);
    });

    it('should_try_again_instead_of_reverting_when_the_server_refuses_a_secret', async () => {
      await createCollection(database, { id: COLLECTION_ID, name: 'Pagos' });
      await createVariable(database, secretVariable('hunter2'));
      const realPush = server.push.bind(server);
      vi.spyOn(server, 'push').mockImplementationOnce(async (changes) => {
        const results = await realPush(changes);
        return results.map((result) =>
          result.table === 'user_secret_values'
            ? { ...result, status: 'forbidden' as const }
            : result,
        );
      });

      await engine.syncNow();

      expect(await valueOn(database)).toBe('hunter2');
      const [entry] = await listOutbox(database);
      expect(entry).toMatchObject({ tableName: 'user_secret_values', attempts: 1 });
    });

    it('should_repair_a_secret_the_incremental_pull_missed_on_the_next_start', async () => {
      await createCollection(database, { id: COLLECTION_ID, name: 'Pagos' });
      await createVariable(database, secretVariable(''));
      await engine.syncNow();
      const { otherDatabase, otherEngine } = await secondComputer();
      await otherEngine.syncNow();
      await updateVariable(database, secretVariable('late'));
      await engine.syncNow();
      server.forceRev('user_secret_values', VARIABLE_ID, 1);
      await otherEngine.syncNow();
      expect(await valueOn(otherDatabase)).toBe('');

      const restarted = createSyncEngine({
        database: otherDatabase,
        remote: server,
        network: createFakeNetwork(),
        now: () => clock,
      });
      await restarted.syncNow();

      expect(await valueOn(otherDatabase)).toBe('late');
    });
  });

  describe('conflicts', () => {
    async function conflictingEndpointEdit() {
      await syncedEndpoint();
      server.serverEdit('endpoints', ENDPOINT_ID, { name: 'Theirs' });
      await saveEndpoint(database, endpoint({ name: 'Mine' }));
      await engine.syncNow();
    }

    it('should_park_an_endpoint_conflict_for_the_user_and_keep_the_local_edit', async () => {
      await conflictingEndpointEdit();

      const [conflict] = await listConflicts(database);
      expect(conflict).toMatchObject({
        table: 'endpoints',
        reason: 'edited-on-server',
        resolutionNeeded: true,
      });
      expect(await localEndpointName()).toBe('Mine');
      expect(engine.state.getState().conflictCount).toBe(1);
    });

    it('should_not_push_a_parked_conflict_again', async () => {
      await conflictingEndpointEdit();
      const callsBefore = server.pushCalls.length;

      await engine.syncNow();

      expect(server.pushCalls).toHaveLength(callsBefore);
    });

    it('should_push_the_local_version_after_choosing_to_keep_it', async () => {
      await conflictingEndpointEdit();
      const [conflict] = await listConflicts(database);

      await resolveKeepMine(database, conflict.id);
      await engine.syncNow();

      expect(server.row('endpoints', ENDPOINT_ID)?.name).toBe('Mine');
      expect(await listConflicts(database)).toEqual([]);
      expect(engine.state.getState().conflictCount).toBe(0);
    });

    it('should_replace_the_local_version_after_choosing_the_servers', async () => {
      await conflictingEndpointEdit();
      const [conflict] = await listConflicts(database);

      await resolveUseServer(database, conflict.id);
      await engine.syncNow();

      expect(await localEndpointName()).toBe('Theirs');
      expect(await countOutbox(database)).toBe(0);
      expect(server.row('endpoints', ENDPOINT_ID)?.name).toBe('Theirs');
    });

    it('should_keep_the_local_version_as_a_copy_when_asked', async () => {
      await conflictingEndpointEdit();
      const [conflict] = await listConflicts(database);

      await resolveSaveAsCopy(database, conflict.id, 'Mine (copia)');
      await engine.syncNow();

      const names = (await listEndpoints(database, COLLECTION_ID)).map((row) => row.name).sort();
      expect(names).toEqual(['Mine (copia)', 'Theirs']);
      expect(
        (
          await database.select<{ name: string }>(
            'SELECT name FROM endpoints WHERE deleted_at IS NULL',
          )
        ).length,
      ).toBe(2);
    });

    it('should_offer_restoring_an_endpoint_that_was_deleted_on_the_server', async () => {
      await syncedEndpoint();
      server.serverEdit('endpoints', ENDPOINT_ID, { deleted_at: SERVER_NOW });
      await saveEndpoint(database, endpoint({ name: 'Mine' }));

      await engine.syncNow();

      expect((await listConflicts(database))[0]).toMatchObject({ reason: 'deleted-on-server' });
    });

    it('should_let_the_server_win_for_folders_and_leave_a_notice', async () => {
      await createCollection(database, { id: COLLECTION_ID, name: 'Pagos' });
      await createFolder(database, {
        id: FOLDER_ID,
        collectionId: COLLECTION_ID,
        parentId: null,
        name: 'Billing',
        sortOrder: 0,
      });
      await engine.syncNow();
      server.serverEdit('folders', FOLDER_ID, { name: 'Theirs' });
      await renameFolder(database, FOLDER_ID, 'Mine');

      await engine.syncNow();

      expect((await listFolders(database, COLLECTION_ID)).map((row) => row.name)).toEqual([
        'Theirs',
      ]);
      expect(await countOutbox(database)).toBe(0);
      expect((await listConflicts(database))[0]).toMatchObject({
        reason: 'server-won',
        resolutionNeeded: false,
      });
      expect(engine.state.getState().conflictCount).toBe(0);
    });
  });

  describe('permissions', () => {
    async function viewerOfSharedCollection() {
      server.serverInsert('collections', serverCollection());
      server.grant(COLLECTION_ID, 'viewer');
      server.serverInsert('endpoints', serverEndpoint());
      await engine.syncNow();
    }

    it('should_revert_an_edit_the_server_forbids_and_explain_it', async () => {
      await viewerOfSharedCollection();
      await saveEndpoint(database, endpoint({ name: 'Viewer edit', rev: 2 }));

      await engine.syncNow();

      expect(await localEndpointName()).toBe('List');
      expect(await countOutbox(database)).toBe(0);
      expect((await listConflicts(database))[0]).toMatchObject({ reason: 'forbidden' });
    });

    it('should_remove_a_new_row_the_server_forbids', async () => {
      await viewerOfSharedCollection();
      await createEndpoint(
        database,
        endpoint({ id: '40000000-0000-0000-0000-0000000000f1', name: 'Not allowed' }),
      );

      await engine.syncNow();

      expect((await listEndpoints(database, COLLECTION_ID)).map((row) => row.name)).toEqual([
        'List',
      ]);
      expect(await countOutbox(database)).toBe(0);
    });
  });

  describe('triggers', () => {
    it('should_push_a_second_after_the_last_local_write', async () => {
      vi.useFakeTimers();
      await createCollection(database, { id: COLLECTION_ID, name: 'Pagos' });

      engine.notifyLocalWrite();
      await vi.advanceTimersByTimeAsync(999);
      expect(server.pushCalls).toHaveLength(0);
      await vi.advanceTimersByTimeAsync(1);

      expect(server.pushCalls).toHaveLength(1);
      expect(engine.state.getState().pendingCount).toBe(0);
    });

    it('should_fold_calls_made_during_a_cycle_into_one_extra_cycle', async () => {
      await createCollection(database, { id: COLLECTION_ID, name: 'Pagos' });

      await Promise.all([engine.syncNow(), engine.syncNow(), engine.syncNow()]);

      expect(server.pushCalls.length).toBeLessThanOrEqual(1);
      expect(await countOutbox(database)).toBe(0);
    });
  });

  describe('screen refresh and conflict api', () => {
    it('should_bump_the_data_version_only_when_server_data_changed_local_rows', async () => {
      await syncedEndpoint();
      const afterOwnPush = engine.state.getState().dataVersion;

      await engine.syncNow();
      expect(engine.state.getState().dataVersion).toBe(afterOwnPush);

      server.serverEdit('endpoints', ENDPOINT_ID, { name: 'Theirs' });
      await engine.syncNow();

      expect(engine.state.getState().dataVersion).toBeGreaterThan(afterOwnPush);
    });

    it('should_resolve_a_conflict_through_the_engine_and_push_the_result', async () => {
      await syncedEndpoint();
      server.serverEdit('endpoints', ENDPOINT_ID, { name: 'Theirs' });
      await saveEndpoint(database, endpoint({ name: 'Mine' }));
      await engine.syncNow();
      const [conflict] = await engine.listConflicts();

      await engine.resolveConflict(conflict.id, { kind: 'keep-mine' });
      await engine.syncNow();

      expect(server.row('endpoints', ENDPOINT_ID)?.name).toBe('Mine');
      expect(engine.state.getState().conflictCount).toBe(0);
    });

    it('should_hide_a_dismissed_notice', async () => {
      await createCollection(database, { id: COLLECTION_ID, name: 'Pagos' });
      await createFolder(database, {
        id: FOLDER_ID,
        collectionId: COLLECTION_ID,
        parentId: null,
        name: 'Billing',
        sortOrder: 0,
      });
      await engine.syncNow();
      server.serverEdit('folders', FOLDER_ID, { name: 'Theirs' });
      await renameFolder(database, FOLDER_ID, 'Mine');
      await engine.syncNow();
      const [notice] = await engine.listConflicts();

      await engine.dismissNotice(notice.id);

      expect(await engine.listConflicts()).toEqual([]);
    });
  });

  describe('observeWrites', () => {
    it('should_notify_after_a_committed_write_but_not_after_a_read_or_a_failure', async () => {
      const observed = observeWrites(database);
      const listener = vi.fn();
      observed.onWrite(listener);

      await observed.database.select('SELECT 1');
      expect(listener).not.toHaveBeenCalled();

      await createCollection(observed.database, { id: COLLECTION_ID, name: 'Pagos' });
      expect(listener).toHaveBeenCalledTimes(1);

      await expect(
        observed.database.transaction([{ query: 'INSERT INTO nope VALUES (1)' }]),
      ).rejects.toThrow();
      expect(listener).toHaveBeenCalledTimes(1);
    });
  });

  it('should_ignore_updates_to_variables_when_nothing_changed_on_the_server', async () => {
    await createCollection(database, { id: COLLECTION_ID, name: 'Pagos' });
    await createVariable(database, variable());
    await engine.syncNow();

    await updateVariable(database, variable({ value: 'y' }));
    await engine.syncNow();

    expect(server.row('variables', VARIABLE_ID)).toMatchObject({ value: 'y' });
  });
});
