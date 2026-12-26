import type { SqlDatabase, SqlStatement } from '../database';
import type { VariableRecord } from '../records';
import { toSealed, toStoredValue } from '../sealed-columns';
import { NOT_DELETED, nowIso, softDelete, toBoolean, toFlag } from '../sql';

interface VariableRow {
  id: string;
  collection_id: string;
  environment_id: string | null;
  key: string;
  value: string;
  is_secret: number;
  is_protected: number;
  enabled: number;
  value_ciphertext: string | null;
  nonce: string | null;
}

function toRecord(row: VariableRow): VariableRecord {
  return {
    id: row.id,
    collectionId: row.collection_id,
    environmentId: row.environment_id,
    key: row.key,
    value: row.value,
    isSecret: toBoolean(row.is_secret),
    isProtected: toBoolean(row.is_protected),
    sealed: toSealed(row.value_ciphertext, row.nonce),
    enabled: toBoolean(row.enabled),
  };
}

/** Variables of the collection (`environmentId === null`) and of all its environments. */
export async function listVariables(
  database: SqlDatabase,
  collectionId: string,
): Promise<VariableRecord[]> {
  const rows = await database.select<VariableRow>(
    `SELECT id, collection_id, environment_id, key, value, is_secret, is_protected, enabled,
       value_ciphertext, nonce
     FROM variables WHERE collection_id = ? AND ${NOT_DELETED} ORDER BY key COLLATE NOCASE`,
    [collectionId],
  );
  return rows.map(toRecord);
}

export function createVariableStatement(variable: VariableRecord): SqlStatement {
  const stored = toStoredValue(variable);
  return {
    query: `INSERT INTO variables (id, collection_id, environment_id, key, value, value_ciphertext, nonce,
              is_secret, is_protected, enabled, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    values: [
      variable.id,
      variable.collectionId,
      variable.environmentId,
      variable.key,
      stored.value,
      stored.valueCiphertext,
      stored.nonce,
      toFlag(variable.isSecret || variable.isProtected),
      toFlag(variable.isProtected),
      toFlag(variable.enabled),
      nowIso(),
    ],
  };
}

export async function createVariable(
  database: SqlDatabase,
  variable: VariableRecord,
): Promise<void> {
  await database.transaction([createVariableStatement(variable)]);
}

export async function updateVariable(
  database: SqlDatabase,
  variable: VariableRecord,
): Promise<void> {
  const stored = toStoredValue(variable);
  await database.transaction([
    {
      query: `UPDATE variables SET key = ?, value = ?, value_ciphertext = ?, nonce = ?, is_secret = ?,
                is_protected = ?, enabled = ?, updated_at = ? WHERE id = ?`,
      values: [
        variable.key,
        stored.value,
        stored.valueCiphertext,
        stored.nonce,
        toFlag(variable.isSecret || variable.isProtected),
        toFlag(variable.isProtected),
        toFlag(variable.enabled),
        nowIso(),
        variable.id,
      ],
    },
  ]);
}

export async function deleteVariable(database: SqlDatabase, id: string): Promise<void> {
  await database.transaction([softDelete('variables', 'id', id, nowIso())]);
}

/** Drops every protected value on this computer (vault reset); the variables themselves stay. */
export async function clearProtectedValues(database: SqlDatabase): Promise<void> {
  const timestamp = nowIso();
  await database.transaction(
    ['variables', 'custom_variables'].map((table) => ({
      query: `UPDATE ${table} SET value_ciphertext = NULL, nonce = NULL, updated_at = ?
              WHERE is_protected = 1 AND value_ciphertext IS NOT NULL`,
      values: [timestamp],
    })),
  );
}
