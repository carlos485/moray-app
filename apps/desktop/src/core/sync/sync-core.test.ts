import { describe, expect, it } from 'vitest';
import { isDue, nextRetryAt, retryDelayMs } from './backoff';
import { deriveIndicator } from './indicator';
import { orderForPush } from './push-order';
import { interpretResult } from './push-outcome';
import { toServerChange } from './push-payload';
import { collectionsToRemove, decidePullRow, keepsLocalValue } from './pull-plan';
import { planReconciliation } from './reconcile';
import type { PendingChange, PushResult, Row, SyncTable } from './types';

let nextId = 1;
function change(
  table: SyncTable,
  rowId: string,
  payload: Row = {},
  overrides: Partial<PendingChange> = {},
): PendingChange {
  return {
    id: nextId++,
    table,
    rowId,
    operation: 'upsert',
    payload: { id: rowId, ...payload },
    baseRev: 0,
    attempts: 0,
    retryAt: null,
    ...overrides,
  };
}

describe('toServerChange', () => {
  it('should_convert_sqlite_flags_to_booleans', () => {
    const result = toServerChange(
      change('variables', 'v1', {
        key: 'k',
        value: 'v',
        is_secret: 0,
        is_protected: 0,
        enabled: 1,
      }),
    );

    expect(result.data).toMatchObject({ is_secret: false, is_protected: false, enabled: true });
  });

  it('should_blank_the_value_of_a_shared_secret_variable', () => {
    const result = toServerChange(change('variables', 'v1', { value: 'hunter2', is_secret: 1 }));

    expect(result.data).toMatchObject({ value: '', is_secret: true });
  });

  it('should_keep_the_value_of_a_custom_variable_because_only_its_owner_can_read_it', () => {
    const result = toServerChange(
      change('custom_variables', 'cv1', { value: 'abc', is_secret: 1 }),
    );

    expect(result.data).toMatchObject({ value: 'abc' });
  });

  it('should_send_no_data_for_a_delete_and_keep_the_base_rev', () => {
    const result = toServerChange(
      change('endpoints', 'e1', {}, { operation: 'delete', baseRev: 9 }),
    );

    expect(result).toEqual({ table: 'endpoints', op: 'delete', id: 'e1', base_rev: 9 });
  });
});

describe('orderForPush', () => {
  it('should_send_parent_tables_before_children', () => {
    const ordered = orderForPush([
      change('endpoints', 'e1'),
      change('collections', 'c1'),
      change('folders', 'f1'),
    ]);

    expect(ordered.map((entry) => entry.table)).toEqual(['collections', 'folders', 'endpoints']);
  });

  it('should_send_a_parent_folder_before_its_child_whatever_the_outbox_order', () => {
    const ordered = orderForPush([
      change('folders', 'child', { parent_id: 'parent' }),
      change('folders', 'grandchild', { parent_id: 'child' }),
      change('folders', 'parent', { parent_id: null }),
    ]);

    expect(ordered.map((entry) => entry.rowId)).toEqual(['parent', 'child', 'grandchild']);
  });

  it('should_not_loop_forever_on_a_folder_cycle', () => {
    const ordered = orderForPush([
      change('folders', 'a', { parent_id: 'b' }),
      change('folders', 'b', { parent_id: 'a' }),
    ]);

    expect(ordered).toHaveLength(2);
  });

  it('should_keep_outbox_order_among_equals', () => {
    const first = change('endpoints', 'e1');
    const second = change('endpoints', 'e2');

    expect(orderForPush([second, first]).map((entry) => entry.rowId)).toEqual(['e1', 'e2']);
  });
});

describe('interpretResult', () => {
  const endpointChange = change('endpoints', 'e1', {
    name: 'Mine',
    sort_order: 0,
    deleted_at: null,
  });
  const result = (overrides: Partial<PushResult>): PushResult => ({
    table: 'endpoints',
    id: 'e1',
    status: 'applied',
    ...overrides,
  });

  it('should_report_the_new_rev_when_applied', () => {
    expect(interpretResult(endpointChange, result({ rev: 5 }))).toEqual({
      kind: 'applied',
      rev: 5,
    });
  });

  it('should_treat_a_conflict_as_applied_when_the_server_already_holds_the_change', () => {
    const action = interpretResult(
      endpointChange,
      result({
        status: 'conflict',
        server_row: { id: 'e1', name: 'Mine', sort_order: 0, deleted_at: null, rev: 8 },
      }),
    );

    expect(action).toEqual({ kind: 'applied', rev: 8 });
  });

  it('should_ask_the_user_when_an_endpoint_was_edited_on_the_server', () => {
    const serverRow = { id: 'e1', name: 'Theirs', sort_order: 0, deleted_at: null, rev: 8 };

    expect(
      interpretResult(endpointChange, result({ status: 'conflict', server_row: serverRow })),
    ).toEqual({
      kind: 'needs-resolution',
      serverRow,
      reason: 'edited-on-server',
    });
  });

  it('should_offer_restoring_when_the_endpoint_was_deleted_on_the_server', () => {
    const serverRow = { id: 'e1', name: 'Mine', deleted_at: '2026-01-01T00:00:00Z', rev: 8 };

    expect(
      interpretResult(endpointChange, result({ status: 'conflict', server_row: serverRow })),
    ).toMatchObject({ kind: 'needs-resolution', reason: 'deleted-on-server' });
  });

  it('should_let_the_server_win_for_tables_without_a_resolution_dialog', () => {
    const folder = change('folders', 'f1', { name: 'Mine' });
    const serverRow = { id: 'f1', name: 'Theirs', rev: 3 };

    expect(
      interpretResult(
        folder,
        result({ table: 'folders', id: 'f1', status: 'conflict', server_row: serverRow }),
      ),
    ).toEqual({ kind: 'server-wins', serverRow });
  });

  it('should_compare_a_secret_variable_without_its_private_value', () => {
    const secret = change('variables', 'v1', { key: 'token', value: 'hunter2', is_secret: 1 });
    const serverRow = { id: 'v1', key: 'token', value: '', is_secret: true, rev: 4 };

    expect(
      interpretResult(
        secret,
        result({ table: 'variables', id: 'v1', status: 'conflict', server_row: serverRow }),
      ),
    ).toEqual({ kind: 'applied', rev: 4 });
  });

  it('should_retry_a_secret_the_server_refuses_instead_of_reverting_the_variable', () => {
    const secret = change('user_secret_values', 'v1', { value: 'hunter2' });

    expect(
      interpretResult(
        secret,
        result({
          table: 'user_secret_values',
          id: 'v1',
          status: 'forbidden',
          detail: 'no variable',
        }),
      ).kind,
    ).toBe('retry');
  });

  it('should_let_the_server_win_a_secret_conflict', () => {
    const secret = change('user_secret_values', 'v1', { value: 'mine' });
    const serverRow = { id: 'v1', value: 'theirs', rev: 4 };

    expect(
      interpretResult(
        secret,
        result({
          table: 'user_secret_values',
          id: 'v1',
          status: 'conflict',
          server_row: serverRow,
        }),
      ),
    ).toEqual({ kind: 'server-wins', serverRow });
  });

  it('should_not_retry_a_forbidden_change', () => {
    expect(
      interpretResult(endpointChange, result({ status: 'forbidden', detail: 'viewer' })),
    ).toEqual({
      kind: 'forbidden',
      detail: 'viewer',
    });
  });

  it.each([
    [result({ status: 'invalid', detail: 'bad reference' })],
    [result({ status: 'conflict' })],
    [undefined],
  ])('should_retry_when_the_outcome_is_%j', (outcome) => {
    expect(interpretResult(endpointChange, outcome).kind).toBe('retry');
  });
});

describe('backoff', () => {
  it.each([
    [0, 0],
    [1, 1_000],
    [2, 2_000],
    [5, 16_000],
    [20, 300_000],
  ])('should_wait_%i_failures_for_%i_ms', (failures, expected) => {
    expect(retryDelayMs(failures)).toBe(expected);
  });

  it('should_become_due_once_the_retry_time_passes', () => {
    const now = new Date('2026-01-01T00:00:10Z');
    const retryAt = nextRetryAt(new Date('2026-01-01T00:00:00Z'), 4);

    expect(isDue(retryAt, new Date(now.getTime() - 3_000))).toBe(false);
    expect(isDue(retryAt, now)).toBe(true);
    expect(isDue(null, now)).toBe(true);
  });
});

describe('decidePullRow', () => {
  const pending = new Set(['endpoints:e1']);

  it('should_skip_rows_with_unpushed_local_edits', () => {
    expect(decidePullRow('endpoints', { id: 'e1', rev: 9 }, 3, pending)).toBe('skip-pending');
  });

  it('should_skip_rows_this_device_already_has_at_that_rev_or_newer', () => {
    expect(decidePullRow('endpoints', { id: 'e2', rev: 4 }, 4, pending)).toBe('skip-stale');
    expect(decidePullRow('endpoints', { id: 'e2', rev: 3 }, 4, pending)).toBe('skip-stale');
  });

  it('should_apply_new_and_newer_rows', () => {
    expect(decidePullRow('endpoints', { id: 'e2', rev: 5 }, 4, pending)).toBe('apply');
    expect(decidePullRow('endpoints', { id: 'e3', rev: 1 }, undefined, pending)).toBe('apply');
  });
});

describe('collectionsToRemove', () => {
  it('should_remove_synced_collections_that_are_no_longer_reachable', () => {
    const local = [
      { id: 'kept', rev: 3 },
      { id: 'lost', rev: 4 },
      { id: 'unsynced', rev: 0 },
    ];

    expect(collectionsToRemove(local, [{ collection_id: 'kept', role: 'owner' }])).toEqual([
      'lost',
    ]);
  });
});

describe('keepsLocalValue', () => {
  it('should_keep_the_local_value_of_secret_variables_only', () => {
    expect(keepsLocalValue('variables', { is_secret: true })).toBe(true);
    expect(keepsLocalValue('variables', { is_secret: false })).toBe(false);
    expect(keepsLocalValue('custom_variables', { is_secret: true })).toBe(false);
  });
});

describe('planReconciliation', () => {
  const version = (table: SyncTable, id: string, rev: number) => ({ table, id, rev });

  it('should_fetch_rows_that_are_new_or_at_a_different_rev', () => {
    const plan = planReconciliation(
      [
        version('endpoints', 'same', 5),
        version('endpoints', 'changed', 9),
        version('folders', 'new', 2),
      ],
      [version('endpoints', 'same', 5), version('endpoints', 'changed', 7)],
      new Set(),
    );

    expect(plan.toFetch).toEqual({ endpoints: ['changed'], folders: ['new'] });
  });

  it('should_not_fetch_rows_with_pending_local_edits', () => {
    const plan = planReconciliation(
      [version('endpoints', 'e1', 9)],
      [version('endpoints', 'e1', 7)],
      new Set(['endpoints:e1']),
    );

    expect(plan.toFetch).toEqual({});
  });

  it('should_remove_synced_rows_the_server_no_longer_lists_children_first', () => {
    const plan = planReconciliation(
      [],
      [
        version('collections', 'c1', 2),
        version('endpoints', 'e1', 3),
        version('folders', 'new', 0),
      ],
      new Set(),
    );

    expect(plan.toRemove.map((row) => row.id)).toEqual(['e1', 'c1']);
  });

  it('should_keep_rows_that_were_never_synced_or_have_pending_edits', () => {
    const plan = planReconciliation(
      [],
      [version('endpoints', 'draft', 0), version('endpoints', 'editing', 4)],
      new Set(['endpoints:editing']),
    );

    expect(plan.toRemove).toEqual([]);
  });
});

describe('deriveIndicator', () => {
  const base = { online: true, syncing: false, pendingCount: 0, conflictCount: 0, hasError: false };

  it.each([
    [{}, 'synced'],
    [{ pendingCount: 3 }, 'pending'],
    [{ hasError: true, pendingCount: 3 }, 'error'],
    [{ syncing: true, pendingCount: 3 }, 'syncing'],
    [{ online: false, pendingCount: 3, syncing: true }, 'offline'],
    [{ conflictCount: 1, online: false }, 'conflict'],
  ])('should_show_%j_as_%s', (overrides, expected) => {
    expect(deriveIndicator({ ...base, ...overrides })).toBe(expected);
  });
});
