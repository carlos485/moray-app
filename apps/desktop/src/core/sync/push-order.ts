import { SYNC_TABLES, type PendingChange } from './types';

function folderDepths(changes: PendingChange[]): Map<string, number> {
  const parentOf = new Map<string, string | null>();
  for (const change of changes) {
    if (change.table === 'folders') {
      parentOf.set(change.rowId, (change.payload.parent_id as string | null | undefined) ?? null);
    }
  }
  const depths = new Map<string, number>();
  for (const id of parentOf.keys()) {
    let depth = 0;
    const seen = new Set<string>([id]);
    let parent = parentOf.get(id) ?? null;
    // Only parents inside this batch matter: the others already exist on the server.
    while (parent !== null && parentOf.has(parent) && !seen.has(parent)) {
      depth += 1;
      seen.add(parent);
      parent = parentOf.get(parent) ?? null;
    }
    depths.set(id, depth);
  }
  return depths;
}

/** Parents before children, because the server verifies references as each change applies.
 * Ties keep outbox order. */
export function orderForPush(changes: PendingChange[]): PendingChange[] {
  const depths = folderDepths(changes);
  const depthOf = (change: PendingChange) => depths.get(change.rowId) ?? 0;
  return [...changes].sort(
    (a, b) =>
      SYNC_TABLES.indexOf(a.table) - SYNC_TABLES.indexOf(b.table) ||
      depthOf(a) - depthOf(b) ||
      a.id - b.id,
  );
}
