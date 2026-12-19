import { rowKey, SYNC_TABLES, type RowVersion, type SyncTable } from './types';

export interface ReconcilePlan {
  /** Ids to request from the server, per table: new to this device or at a different rev. */
  toFetch: Partial<Record<SyncTable, string[]>>;
  /** Rows synced before that the server no longer lists (access lost, purged). */
  toRemove: RowVersion[];
}

/**
 * Full reconciliation (SPEC §12.3): compares what the server lists with what this device holds.
 * It repairs anything the incremental pull missed, such as a transaction that committed with a
 * lower rev than the last one read.
 */
export function planReconciliation(
  server: readonly RowVersion[],
  local: readonly RowVersion[],
  pendingKeys: ReadonlySet<string>,
): ReconcilePlan {
  const localRevs = new Map(local.map((row) => [rowKey(row.table, row.id), row.rev]));
  const serverKeys = new Set(server.map((row) => rowKey(row.table, row.id)));
  const toFetch: ReconcilePlan['toFetch'] = {};

  for (const row of server) {
    const key = rowKey(row.table, row.id);
    if (pendingKeys.has(key) || localRevs.get(key) === row.rev) continue;
    (toFetch[row.table] ??= []).push(row.id);
  }

  const toRemove = local
    .filter((row) => row.rev > 0)
    .filter((row) => {
      const key = rowKey(row.table, row.id);
      return !serverKeys.has(key) && !pendingKeys.has(key);
    })
    .sort((a, b) => SYNC_TABLES.indexOf(b.table) - SYNC_TABLES.indexOf(a.table));
  return { toFetch, toRemove };
}
