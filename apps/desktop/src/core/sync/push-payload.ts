import type { PendingChange, Row, ServerChange, SyncTable } from './types';

const BOOLEAN_COLUMNS: Partial<Record<SyncTable, readonly string[]>> = {
  variables: ['is_secret', 'is_protected', 'enabled'],
  custom_variables: ['is_secret', 'is_protected', 'enabled'],
};

const SECRET_VALUE_PLACEHOLDER = '';

export function booleanColumns(table: SyncTable): readonly string[] {
  return BOOLEAN_COLUMNS[table] ?? [];
}

/** SQLite stores flags as 0/1 while the server expects booleans. */
export function normalizeRow(table: SyncTable, row: Row): Row {
  const normalized: Row = { ...row };
  for (const column of booleanColumns(table)) {
    if (column in normalized && typeof normalized[column] === 'number') {
      normalized[column] = normalized[column] === 1;
    }
  }
  return normalized;
}

/**
 * A secret variable's value never leaves the device through the shared variable row: each user
 * keeps their own value (SPEC §5.5). The server rejects a non-empty value there.
 */
function withoutSharedSecret(table: SyncTable, data: Row): Row {
  const isSharedSecret = table === 'variables' && data.is_secret === true;
  return isSharedSecret ? { ...data, value: SECRET_VALUE_PLACEHOLDER } : data;
}

/** Column values exactly as they are sent, and as the server stores them. */
export function toServerData(table: SyncTable, payload: Row): Row {
  return withoutSharedSecret(table, normalizeRow(table, payload));
}

export function toServerChange(change: PendingChange): ServerChange {
  const base = {
    table: change.table,
    op: change.operation,
    id: change.rowId,
    base_rev: change.baseRev,
  };
  if (change.operation === 'delete') return base;
  return { ...base, data: toServerData(change.table, change.payload) };
}
