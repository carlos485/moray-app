import { booleanColumns } from '../../core/sync/push-payload';
import { keepsLocalValue } from '../../core/sync/pull-plan';
import type { Row, SyncTable } from '../../core/sync/types';
import type { SqlStatement, SqlValue } from '../local/database';
import { SYNCED_TABLES } from '../local/migrations/002-sync';
import { SECRET_VALUES_TABLE } from '../local/migrations/003-secret-values';

const AUDIT_COLUMNS = ['rev', 'updated_at', 'updated_by'];
const LOCAL_ONLY_COLUMNS: Partial<Record<SyncTable, string[]>> = { collections: ['owner_id'] };
const SHARED_SECRET_VALUE_COLUMN = 'value';

interface TableSpec {
  columns: string[];
  json: readonly string[];
  booleans: readonly string[];
}

function specOf(table: SyncTable): TableSpec {
  const synced = SYNCED_TABLES.find((candidate) => candidate.name === table);
  if (!synced) throw new Error(`Unknown synced table: ${table}`);
  return {
    columns: [...synced.columns, ...(LOCAL_ONLY_COLUMNS[table] ?? []), ...AUDIT_COLUMNS],
    json: synced.jsonColumns ?? [],
    booleans: booleanColumns(table),
  };
}

function toLocalValue(spec: TableSpec, column: string, value: unknown): SqlValue {
  if (value === null || value === undefined) return null;
  if (spec.json.includes(column)) return JSON.stringify(value);
  if (spec.booleans.includes(column)) return value === true || value === 1 ? 1 : 0;
  return value as SqlValue;
}

/** Writes a server row over the local one. The caller wraps this in `beginRemoteApply`, so the
 * write is not queued back to the server. */
export function upsertServerRow(table: SyncTable, row: Row): SqlStatement {
  if (table === SECRET_VALUES_TABLE) {
    // The secret lives in `variables.value`; the id of its row is the id of the variable.
    return {
      query: 'UPDATE variables SET value = ?, secret_rev = ? WHERE id = ?',
      values: [String(row.value ?? ''), Number(row.rev), String(row.id)],
    };
  }
  const spec = specOf(table);
  const columns = spec.columns;
  // A shared secret variable keeps this device's value: the server only ever holds ''.
  const preserved = keepsLocalValue(table, row) ? [SHARED_SECRET_VALUE_COLUMN] : [];
  const updated = columns.filter((column) => column !== 'id' && !preserved.includes(column));
  return {
    query: `INSERT INTO ${table} (${columns.join(', ')}) VALUES (${columns.map(() => '?').join(', ')})
            ON CONFLICT (id) DO UPDATE SET ${updated.map((c) => `${c} = excluded.${c}`).join(', ')}`,
    values: columns.map((column) => toLocalValue(spec, column, row[column])),
  };
}

/** Inserts a brand-new local row from an outbox payload, queueing it like any local write. */
export function insertPayloadRow(table: SyncTable, payload: Row, timestamp: string): SqlStatement {
  const spec = specOf(table);
  const columns = spec.columns.filter(
    (column) => column in payload && !AUDIT_COLUMNS.includes(column),
  );
  const allColumns = [...columns, 'updated_at'];
  return {
    query: `INSERT INTO ${table} (${allColumns.join(', ')}) VALUES (${allColumns.map(() => '?').join(', ')})`,
    values: [...columns.map((column) => toLocalValue(spec, column, payload[column])), timestamp],
  };
}

export function hardDeleteRow(table: SyncTable, id: string): SqlStatement {
  if (table === SECRET_VALUES_TABLE) {
    // Only the sync bookkeeping goes; the value stays on this device.
    return { query: 'UPDATE variables SET secret_rev = 0 WHERE id = ?', values: [id] };
  }
  return { query: `DELETE FROM ${table} WHERE id = ?`, values: [id] };
}
