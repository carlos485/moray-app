export type SyncIndicator = 'conflict' | 'offline' | 'syncing' | 'error' | 'pending' | 'synced';

export interface SyncSnapshot {
  online: boolean;
  syncing: boolean;
  pendingCount: number;
  conflictCount: number;
  hasError: boolean;
}

/** The single state shown by the ⟳ icon. A conflict outranks everything: it needs the user. */
export function deriveIndicator(snapshot: SyncSnapshot): SyncIndicator {
  if (snapshot.conflictCount > 0) return 'conflict';
  if (!snapshot.online) return 'offline';
  if (snapshot.syncing) return 'syncing';
  if (snapshot.hasError) return 'error';
  return snapshot.pendingCount > 0 ? 'pending' : 'synced';
}
