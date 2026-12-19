import { APPLYING_REMOTE_KEY } from '../migrations/002-sync';
import type { SqlDatabase, SqlStatement } from '../database';

export type OutboxOperation = 'upsert' | 'delete';

export interface OutboxEntry {
  id: number;
  tableName: string;
  rowId: string;
  operation: OutboxOperation;
  payload: Record<string, unknown>;
  baseRev: number;
  attempts: number;
  lastError: string | null;
  retryAt: string | null;
}

interface OutboxRow {
  id: number;
  table_name: string;
  row_id: string;
  op: OutboxOperation;
  payload: string;
  base_rev: number;
  attempts: number;
  last_error: string | null;
  retry_at: string | null;
}

const SELECT_COLUMNS =
  'id, table_name, row_id, op, payload, base_rev, attempts, last_error, retry_at';

function toEntry(row: OutboxRow): OutboxEntry {
  return {
    id: row.id,
    tableName: row.table_name,
    rowId: row.row_id,
    operation: row.op,
    payload: JSON.parse(row.payload) as Record<string, unknown>,
    baseRev: row.base_rev,
    attempts: row.attempts,
    lastError: row.last_error,
    retryAt: row.retry_at,
  };
}

/** Oldest first: the order in which changes must reach the server. */
export async function listOutbox(database: SqlDatabase): Promise<OutboxEntry[]> {
  const rows = await database.select<OutboxRow>(`SELECT ${SELECT_COLUMNS} FROM outbox ORDER BY id`);
  return rows.map(toEntry);
}

export async function countOutbox(database: SqlDatabase): Promise<number> {
  const rows = await database.select<{ total: number }>('SELECT COUNT(*) AS total FROM outbox');
  return rows[0].total;
}

/** Statements to bracket a transaction that applies server data: the outbox triggers stay quiet. */
export function beginRemoteApply(): SqlStatement {
  return {
    query: `INSERT INTO sync_state (key, value) VALUES (?, '1')
            ON CONFLICT (key) DO UPDATE SET value = '1'`,
    values: [APPLYING_REMOTE_KEY],
  };
}

export function endRemoteApply(): SqlStatement {
  return { query: 'DELETE FROM sync_state WHERE key = ?', values: [APPLYING_REMOTE_KEY] };
}
