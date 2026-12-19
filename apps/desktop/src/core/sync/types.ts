/** Tables the sync engine moves, in the order a push must apply them (parents first). */
export const SYNC_TABLES = [
  'collections',
  'folders',
  'environments',
  'endpoints',
  'variables',
  'custom_variables',
  'custom_variable_targets',
  'user_secret_values',
] as const;

export type SyncTable = (typeof SYNC_TABLES)[number];

export type PushOperation = 'upsert' | 'delete';

export type Row = Record<string, unknown>;

/** One outbox entry waiting to reach the server. */
export interface PendingChange {
  id: number;
  table: SyncTable;
  rowId: string;
  operation: PushOperation;
  /** Local column values: flags as 0/1, JSON columns already parsed. */
  payload: Row;
  baseRev: number;
  attempts: number;
  retryAt: string | null;
}

/** Shape expected by the `push_changes` RPC. */
export interface ServerChange {
  table: SyncTable;
  op: PushOperation;
  id: string;
  base_rev: number;
  data?: Row;
}

export type PushStatus = 'applied' | 'conflict' | 'forbidden' | 'invalid';

/** One element of the `push_changes` reply. */
export interface PushResult {
  table: string;
  id: string;
  status: PushStatus;
  rev?: number;
  server_row?: Row;
  detail?: string;
}

export interface CollectionAccess {
  collection_id: string;
  role: 'owner' | 'editor' | 'viewer';
}

export interface RowVersion {
  table: SyncTable;
  id: string;
  rev: number;
}

export function isSyncTable(name: string): name is SyncTable {
  return (SYNC_TABLES as readonly string[]).includes(name);
}

export function rowKey(table: string, id: string): string {
  return `${table}:${id}`;
}
