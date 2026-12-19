import { isSyncTable, type Row, type SyncTable } from '../../core/sync/types';
import type { SqlDatabase, SqlStatement } from '../local/database';
import { beginRemoteApply, endRemoteApply } from '../local/repositories/outbox';
import { newId, nowIso } from '../local/sql';
import { insertPayloadRow, upsertServerRow } from './row-mapping';

const MS_PER_DAY = 24 * 60 * 60 * 1_000;
export const CONFLICT_LOG_RETENTION_DAYS = 7;

export type ConflictReason = 'edited-on-server' | 'deleted-on-server' | 'server-won' | 'forbidden';

export interface ConflictRecord {
  id: string;
  table: SyncTable;
  rowId: string;
  reason: ConflictReason;
  /** True when the user has to choose; false for notices about what already happened. */
  resolutionNeeded: boolean;
  localPayload: Row;
  serverPayload: Row | null;
  createdAt: string;
}

interface ConflictRow {
  id: string;
  table_name: string;
  row_id: string;
  reason: ConflictReason;
  resolution_needed: number;
  local_payload: string;
  server_payload: string | null;
  created_at: string;
}

const SELECT_COLUMNS =
  'id, table_name, row_id, reason, resolution_needed, local_payload, server_payload, created_at';

function toRecord(row: ConflictRow): ConflictRecord | null {
  if (!isSyncTable(row.table_name)) return null;
  return {
    id: row.id,
    table: row.table_name,
    rowId: row.row_id,
    reason: row.reason,
    resolutionNeeded: row.resolution_needed === 1,
    localPayload: JSON.parse(row.local_payload) as Row,
    serverPayload: row.server_payload ? (JSON.parse(row.server_payload) as Row) : null,
    createdAt: row.created_at,
  };
}

/** Unresolved conflicts and notices, newest first. */
export async function listConflicts(database: SqlDatabase): Promise<ConflictRecord[]> {
  const rows = await database.select<ConflictRow>(
    `SELECT ${SELECT_COLUMNS} FROM conflict_log WHERE resolved_at IS NULL ORDER BY created_at DESC`,
  );
  return rows.map(toRecord).filter((record): record is ConflictRecord => record !== null);
}

async function getConflict(database: SqlDatabase, id: string): Promise<ConflictRecord | null> {
  const rows = await database.select<ConflictRow>(
    `SELECT ${SELECT_COLUMNS} FROM conflict_log WHERE id = ? AND resolved_at IS NULL`,
    [id],
  );
  return rows.length > 0 ? toRecord(rows[0]) : null;
}

function markResolved(id: string): SqlStatement {
  return { query: 'UPDATE conflict_log SET resolved_at = ? WHERE id = ?', values: [nowIso(), id] };
}

export async function dismissConflict(database: SqlDatabase, id: string): Promise<void> {
  await database.transaction([markResolved(id)]);
}

/** Notices live 7 days (SPEC §12.4); conflicts still waiting for a decision are never purged. */
export async function purgeOldConflicts(database: SqlDatabase, now: Date): Promise<void> {
  const cutoff = new Date(now.getTime() - CONFLICT_LOG_RETENTION_DAYS * MS_PER_DAY).toISOString();
  await database.transaction([
    {
      query: `DELETE FROM conflict_log WHERE created_at < ? AND (resolution_needed = 0 OR resolved_at IS NOT NULL)`,
      values: [cutoff],
    },
  ]);
}

async function requireOpenConflict(database: SqlDatabase, id: string): Promise<ConflictRecord> {
  const conflict = await getConflict(database, id);
  if (!conflict?.serverPayload || !conflict.resolutionNeeded) {
    throw new Error(`Conflict ${id} is not waiting for a decision.`);
  }
  return conflict;
}

/** "Use mine": the change is pushed again, now based on the server's current revision. */
export async function resolveKeepMine(database: SqlDatabase, id: string): Promise<void> {
  const conflict = await requireOpenConflict(database, id);
  await database.transaction([
    {
      query: `UPDATE outbox SET base_rev = ?, attempts = 0, last_error = NULL, retry_at = NULL
              WHERE table_name = ? AND row_id = ?`,
      values: [Number(conflict.serverPayload?.rev), conflict.table, conflict.rowId],
    },
    markResolved(id),
  ]);
}

function takeServerVersionStatements(conflict: ConflictRecord): SqlStatement[] {
  return [
    beginRemoteApply(),
    upsertServerRow(conflict.table, conflict.serverPayload ?? {}),
    {
      query: 'DELETE FROM outbox WHERE table_name = ? AND row_id = ?',
      values: [conflict.table, conflict.rowId],
    },
    endRemoteApply(),
    markResolved(conflict.id),
  ];
}

/** "Use the server's": the local edit is discarded. */
export async function resolveUseServer(database: SqlDatabase, id: string): Promise<void> {
  await database.transaction(takeServerVersionStatements(await requireOpenConflict(database, id)));
}

/** "Save mine as a copy": keeps the local version as a new row, then takes the server's. */
export async function resolveSaveAsCopy(
  database: SqlDatabase,
  id: string,
  copyName: string,
): Promise<void> {
  const conflict = await requireOpenConflict(database, id);
  const copy = { ...conflict.localPayload, id: newId(), name: copyName, deleted_at: null };
  await database.transaction([
    insertPayloadRow(conflict.table, copy, nowIso()),
    ...takeServerVersionStatements(conflict),
  ]);
}
