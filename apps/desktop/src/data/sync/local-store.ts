import { nextRetryAt } from '../../core/sync/backoff';
import { decidePullRow, collectionsToRemove } from '../../core/sync/pull-plan';
import type { PushAction } from '../../core/sync/push-outcome';
import {
  SYNC_TABLES,
  isSyncTable,
  rowKey,
  type CollectionAccess,
  type PendingChange,
  type Row,
  type RowVersion,
  type SyncTable,
} from '../../core/sync/types';
import type { SqlDatabase, SqlStatement } from '../local/database';
import { beginRemoteApply, endRemoteApply } from '../local/repositories/outbox';
import { newId, nowIso } from '../local/sql';
import type { RowsByTable } from './remote';
import { SECRET_VALUES_TABLE } from '../local/migrations/003-secret-values';
import { hardDeleteRow, upsertServerRow } from './row-mapping';

const LAST_REV_KEY = 'last_rev';
const OPEN_CONFLICT = `c.resolution_needed = 1 AND c.resolved_at IS NULL`;
/** Tables holding `collection_id`, children first, for evicting a collection from this device. */
const COLLECTION_TABLES = [
  'custom_variable_targets',
  'variables',
  'endpoints',
  'environments',
  'folders',
] as const;

/** Per-user secrets are columns of `variables` locally, so their rev lives there too. */
function revSource(table: SyncTable): { from: string; rev: string } {
  return table === SECRET_VALUES_TABLE
    ? { from: 'variables', rev: 'secret_rev' }
    : { from: table, rev: 'rev' };
}

interface OutboxRow {
  id: number;
  table_name: string;
  row_id: string;
  op: PendingChange['operation'];
  payload: string;
  base_rev: number;
  attempts: number;
  retry_at: string | null;
}

function toChange(row: OutboxRow): PendingChange | null {
  if (!isSyncTable(row.table_name)) return null;
  return {
    id: row.id,
    table: row.table_name,
    rowId: row.row_id,
    operation: row.op,
    payload: JSON.parse(row.payload) as Row,
    baseRev: row.base_rev,
    attempts: row.attempts,
    retryAt: row.retry_at,
  };
}

/** Changes ready to push: due for a retry and not parked behind an unresolved conflict. */
export async function listDueChanges(
  database: SqlDatabase,
  now: Date,
  limit: number,
): Promise<PendingChange[]> {
  const rows = await database.select<OutboxRow>(
    `SELECT o.id, o.table_name, o.row_id, o.op, o.payload, o.base_rev, o.attempts, o.retry_at
     FROM outbox o
     WHERE (o.retry_at IS NULL OR o.retry_at <= ?)
       AND NOT EXISTS (
         SELECT 1 FROM conflict_log c
         WHERE c.table_name = o.table_name AND c.row_id = o.row_id AND ${OPEN_CONFLICT}
       )
     ORDER BY o.id LIMIT ?`,
    [now.toISOString(), limit],
  );
  return rows.map(toChange).filter((change): change is PendingChange => change !== null);
}

export async function pendingKeys(database: SqlDatabase): Promise<Set<string>> {
  const rows = await database.select<{ table_name: string; row_id: string }>(
    'SELECT table_name, row_id FROM outbox',
  );
  return new Set(rows.map((row) => rowKey(row.table_name, row.row_id)));
}

export async function earliestRetryAt(database: SqlDatabase): Promise<string | null> {
  const rows = await database.select<{ retry_at: string | null }>(
    'SELECT MIN(retry_at) AS retry_at FROM outbox WHERE retry_at IS NOT NULL',
  );
  return rows[0].retry_at;
}

export async function localVersions(database: SqlDatabase): Promise<RowVersion[]> {
  const perTable = await Promise.all(
    SYNC_TABLES.map(async (table) => {
      const { from, rev } = revSource(table);
      const synced = table === SECRET_VALUES_TABLE ? 'WHERE secret_rev > 0' : '';
      const rows = await database.select<{ id: string; rev: number }>(
        `SELECT id, ${rev} AS rev FROM ${from} ${synced}`,
      );
      return rows.map((row) => ({ table, id: row.id, rev: row.rev }));
    }),
  );
  return perTable.flat();
}

export async function getSyncState(database: SqlDatabase, key: string): Promise<string | null> {
  const rows = await database.select<{ value: string }>(
    'SELECT value FROM sync_state WHERE key = ?',
    [key],
  );
  return rows[0]?.value ?? null;
}

export async function getLastRev(database: SqlDatabase): Promise<number> {
  return Number((await getSyncState(database, LAST_REV_KEY)) ?? 0);
}

function setLastRevStatement(rev: number): SqlStatement {
  return {
    query: `INSERT INTO sync_state (key, value) VALUES (?, ?)
            ON CONFLICT (key) DO UPDATE SET value = excluded.value`,
    values: [LAST_REV_KEY, String(rev)],
  };
}

function conflictStatement(
  change: PendingChange,
  reason: string,
  resolutionNeeded: boolean,
  serverRow: Row | null,
): SqlStatement {
  return {
    query: `INSERT INTO conflict_log (id, table_name, row_id, reason, resolution_needed, local_payload,
              server_payload, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    values: [
      newId(),
      change.table,
      change.rowId,
      reason,
      resolutionNeeded ? 1 : 0,
      JSON.stringify(change.payload),
      serverRow ? JSON.stringify(serverRow) : null,
      nowIso(),
    ],
  };
}

function ackRevStatement(change: PendingChange, rev: number): SqlStatement {
  const { from, rev: column } = revSource(change.table);
  return {
    query: `UPDATE ${from} SET ${column} = ? WHERE id = ? AND ${column} < ?`,
    values: [rev, change.rowId, rev],
  };
}

function dropEntriesFor(change: PendingChange, throughId?: number): SqlStatement {
  return throughId === undefined
    ? {
        query: 'DELETE FROM outbox WHERE table_name = ? AND row_id = ?',
        values: [change.table, change.rowId],
      }
    : {
        query: 'DELETE FROM outbox WHERE table_name = ? AND row_id = ? AND id <= ?',
        values: [change.table, change.rowId, throughId],
      };
}

/**
 * Turns the server's verdict on one change into local statements. A newer edit made while the
 * push was in flight stays queued, rebased onto the rev the server just assigned.
 */
function statementsFor(change: PendingChange, action: PushAction, now: Date): SqlStatement[] {
  switch (action.kind) {
    case 'applied':
      return [
        ...(action.rev === null
          ? []
          : [
              ackRevStatement(change, action.rev),
              {
                query: `UPDATE outbox SET base_rev = ?, attempts = 0, last_error = NULL, retry_at = NULL
                        WHERE table_name = ? AND row_id = ? AND id > ?`,
                values: [action.rev, change.table, change.rowId, change.id],
              },
            ]),
        dropEntriesFor(change, change.id),
      ];
    case 'server-wins':
      return [
        upsertServerRow(change.table, action.serverRow),
        dropEntriesFor(change),
        // Nothing to show for a secret: the notice would put the value on screen.
        ...(change.table === SECRET_VALUES_TABLE
          ? []
          : [conflictStatement(change, 'server-won', false, action.serverRow)]),
      ];
    case 'needs-resolution':
      return [
        {
          query: `DELETE FROM conflict_log WHERE table_name = ? AND row_id = ? AND resolved_at IS NULL
                  AND resolution_needed = 1`,
          values: [change.table, change.rowId],
        },
        conflictStatement(change, action.reason, true, action.serverRow),
      ];
    case 'forbidden':
      return [dropEntriesFor(change), conflictStatement(change, 'forbidden', false, null)];
    case 'retry':
      return [
        {
          query: `UPDATE outbox SET attempts = attempts + 1, last_error = ?, retry_at = ? WHERE id = ?`,
          values: [action.detail, nextRetryAt(now, change.attempts + 1), change.id],
        },
      ];
  }
}

export interface PushOutcome {
  change: PendingChange;
  action: PushAction;
}

export async function applyPushOutcomes(
  database: SqlDatabase,
  outcomes: PushOutcome[],
  now: Date,
): Promise<void> {
  if (outcomes.length === 0) return;
  await database.transaction([
    beginRemoteApply(),
    ...outcomes.flatMap(({ change, action }) => statementsFor(change, action, now)),
    endRemoteApply(),
  ]);
}

async function localRevs(
  database: SqlDatabase,
  table: SyncTable,
  ids: string[],
): Promise<Map<string, number>> {
  if (ids.length === 0) return new Map();
  const { from, rev } = revSource(table);
  const rows = await database.select<{ id: string; rev: number }>(
    `SELECT id, ${rev} AS rev FROM ${from} WHERE id IN (${ids.map(() => '?').join(', ')})`,
    ids,
  );
  return new Map(rows.map((row) => [row.id, row.rev]));
}

async function serverRowStatements(
  database: SqlDatabase,
  rows: RowsByTable,
  pending: ReadonlySet<string>,
): Promise<SqlStatement[]> {
  const statements: SqlStatement[] = [];
  for (const table of SYNC_TABLES) {
    const tableRows = rows[table] ?? [];
    const revs = await localRevs(
      database,
      table,
      tableRows.map((row) => String(row.id)),
    );
    for (const row of tableRows) {
      if (decidePullRow(table, row, revs.get(String(row.id)), pending) === 'apply') {
        statements.push(upsertServerRow(table, row));
      }
    }
  }
  return statements;
}

/** Hard-deletes a collection and everything in it: it is evicted from this device, not deleted. */
function evictCollectionStatements(collectionId: string): SqlStatement[] {
  return [
    ...COLLECTION_TABLES.map((table) => ({
      query: `DELETE FROM ${table} WHERE collection_id = ?`,
      values: [collectionId],
    })),
    { query: 'DELETE FROM collections WHERE id = ?', values: [collectionId] },
    {
      query: `DELETE FROM outbox WHERE row_id = ? OR payload LIKE ?`,
      values: [collectionId, `%"collection_id":"${collectionId}"%`],
    },
    { query: 'DELETE FROM drafts WHERE collection_id = ?', values: [collectionId] },
  ];
}

export interface PullPage {
  rows: RowsByTable;
  access: CollectionAccess[];
  cutoffRev: number;
}

/** Applies one pulled page atomically, without queueing it back, and records how far we got.
 * Returns how many local rows changed, so the caller knows whether the screen must reload. */
export async function applyPullPage(database: SqlDatabase, page: PullPage): Promise<number> {
  const pending = await pendingKeys(database);
  const collections = await database.select<{ id: string; rev: number }>(
    'SELECT id, rev FROM collections',
  );
  const evicted = collectionsToRemove(collections, page.access);
  const changes = [
    ...(await serverRowStatements(database, page.rows, pending)),
    ...evicted.flatMap(evictCollectionStatements),
  ];
  await database.transaction([
    beginRemoteApply(),
    ...changes,
    setLastRevStatement(page.cutoffRev),
    endRemoteApply(),
  ]);
  return changes.length;
}

/** Applies rows fetched during reconciliation and drops rows the server no longer lists. */
export async function applyReconciliation(
  database: SqlDatabase,
  fetched: RowsByTable,
  toRemove: RowVersion[],
): Promise<number> {
  const pending = await pendingKeys(database);
  const changes = [
    ...(await serverRowStatements(database, fetched, pending)),
    ...toRemove.map((row) => hardDeleteRow(row.table, row.id)),
  ];
  if (changes.length === 0) return 0;
  await database.transaction([beginRemoteApply(), ...changes, endRemoteApply()]);
  return changes.length;
}

/** Puts a server row back after a rejected change; rows the server does not show are removed. */
export async function revertRows(
  database: SqlDatabase,
  changes: PendingChange[],
  fetched: RowsByTable,
): Promise<void> {
  if (changes.length === 0) return;
  const returned = new Set(
    SYNC_TABLES.flatMap((table) =>
      (fetched[table] ?? []).map((row) => rowKey(table, String(row.id))),
    ),
  );
  await database.transaction([
    beginRemoteApply(),
    ...changes.map((change) => {
      const row = (fetched[change.table] ?? []).find((candidate) => candidate.id === change.rowId);
      return row && returned.has(rowKey(change.table, change.rowId))
        ? upsertServerRow(change.table, row)
        : hardDeleteRow(change.table, change.rowId);
    }),
    endRemoteApply(),
  ]);
}

export async function countPendingChanges(database: SqlDatabase): Promise<number> {
  const rows = await database.select<{ total: number }>('SELECT COUNT(*) AS total FROM outbox');
  return rows[0].total;
}

export async function countOpenConflicts(database: SqlDatabase): Promise<number> {
  const rows = await database.select<{ total: number }>(
    'SELECT COUNT(*) AS total FROM conflict_log c WHERE c.resolution_needed = 1 AND c.resolved_at IS NULL',
  );
  return rows[0].total;
}
