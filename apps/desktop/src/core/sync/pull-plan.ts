import { rowKey, type CollectionAccess, type Row, type SyncTable } from './types';

export type PullDecision = 'apply' | 'skip-pending' | 'skip-stale';

/**
 * A pulled row is applied unless this device has unpushed edits to it (the push resolves those)
 * or already holds that revision or a newer one.
 */
export function decidePullRow(
  table: SyncTable,
  serverRow: Row,
  localRev: number | undefined,
  pendingKeys: ReadonlySet<string>,
): PullDecision {
  if (pendingKeys.has(rowKey(table, String(serverRow.id)))) return 'skip-pending';
  if (localRev !== undefined && Number(serverRow.rev) <= localRev) return 'skip-stale';
  return 'apply';
}

/** Collections that were synced before but the server no longer lists for this user. Never-synced
 * collections (rev 0) are kept: they simply have not been pushed yet. */
export function collectionsToRemove(
  local: ReadonlyArray<{ id: string; rev: number }>,
  access: readonly CollectionAccess[],
): string[] {
  const reachable = new Set(access.map((entry) => entry.collection_id));
  return local
    .filter((collection) => collection.rev > 0 && !reachable.has(collection.id))
    .map((c) => c.id);
}

/** A secret variable keeps the value stored on this device: the shared row never carries it. */
export function keepsLocalValue(table: SyncTable, serverRow: Row): boolean {
  return table === 'variables' && serverRow.is_secret === true;
}
