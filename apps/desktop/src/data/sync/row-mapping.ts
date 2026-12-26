import { booleanColumns } from '../../core/sync/push-payload';
import { keepsLocalValue } from '../../core/sync/pull-plan';
import type { Row, SyncTable } from '../../core/sync/types';
import type { SqlStatement, SqlValue } from '../local/database';
import { SYNCED_TABLES } from '../local/migrations/002-sync';
import { SECRET_VALUES_TABLE } from '../local/migrations/003-secret-values';
import { PROTECTED_VALUE_COLUMNS } from '../local/migrations/004-protected-values';
import { COLLECTION_COLOR_COLUMN } from '../local/migrations/005-collection-color';
import { ENVIRONMENT_COLOR_COLUMN } from '../local/migrations/006-environment-color';
import { PATH_PARAMS_COLUMN } from '../local/migrations/007-path-params';
import { byteaHexToBase64 } from '../../core/vault/bytea';

const AUDIT_COLUMNS = ['rev', 'updated_at', 'updated_by'];
const LOCAL_ONLY_COLUMNS: Partial<Record<SyncTable, string[]>> = { collections: ['owner_id'] };
/** Columns added by later migrations, so they are not in `SYNCED_TABLES`. */
const LATER_COLUMNS: Partial<Record<SyncTable, string[]>> = {
  collections: [COLLECTION_COLOR_COLUMN],
  environments: [ENVIRONMENT_COLOR_COLUMN],
  endpoints: [PATH_PARAMS_COLUMN],
};
const LATER_JSON_COLUMNS: Partial<Record<SyncTable, string[]>> = {
  endpoints: [PATH_PARAMS_COLUMN],
};
const SHARED_SECRET_VALUE_COLUMN = 'value';
/** Tables whose rows carry a protected value next to the regular columns. */
const PROTECTED_VALUE_TABLES: readonly SyncTable[] = ['custom_variables'];

interface TableSpec {
  columns: string[];
  json: readonly string[];
  booleans: readonly string[];
}

function specOf(table: SyncTable): TableSpec {
  const synced = SYNCED_TABLES.find((candidate) => candidate.name === table);
  if (!synced) throw new Error(`Unknown synced table: ${table}`);
  return {
    columns: [
      ...synced.columns,
      ...(PROTECTED_VALUE_TABLES.includes(table) ? PROTECTED_VALUE_COLUMNS : []),
      ...(LATER_COLUMNS[table] ?? []),
      ...(LOCAL_ONLY_COLUMNS[table] ?? []),
      ...AUDIT_COLUMNS,
    ],
    json: [...(synced.jsonColumns ?? []), ...(LATER_JSON_COLUMNS[table] ?? [])],
    booleans: booleanColumns(table),
  };
}

function isProtectedValueColumn(column: string): boolean {
  return (PROTECTED_VALUE_COLUMNS as readonly string[]).includes(column);
}

function toLocalValue(spec: TableSpec, column: string, value: unknown): SqlValue {
  // A server still without the column sends nothing: the endpoint has no path params.
  if (column === PATH_PARAMS_COLUMN) return JSON.stringify(value ?? []);
  if (value === null || value === undefined) return null;
  if (isProtectedValueColumn(column) && typeof value === 'string') return byteaHexToBase64(value);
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
      query:
        'UPDATE variables SET value = ?, value_ciphertext = ?, nonce = ?, secret_rev = ? WHERE id = ?',
      values: [
        String(row.value ?? ''),
        toLocalValue(specOf('custom_variables'), 'value_ciphertext', row.value_ciphertext),
        toLocalValue(specOf('custom_variables'), 'nonce', row.nonce),
        Number(row.rev),
        String(row.id),
      ],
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
