import type { SqlDatabase } from '../database';
import type { VariableRecord } from '../records';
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
    enabled: toBoolean(row.enabled),
  };
}

/** Variables of the collection (`environmentId === null`) and of all its environments. */
export async function listVariables(
  database: SqlDatabase,
  collectionId: string,
): Promise<VariableRecord[]> {
  const rows = await database.select<VariableRow>(
    `SELECT id, collection_id, environment_id, key, value, is_secret, is_protected, enabled
     FROM variables WHERE collection_id = ? AND ${NOT_DELETED} ORDER BY key COLLATE NOCASE`,
    [collectionId],
  );
  return rows.map(toRecord);
}

export async function createVariable(
  database: SqlDatabase,
  variable: VariableRecord,
): Promise<void> {
  await database.transaction([
    {
      query: `INSERT INTO variables (id, collection_id, environment_id, key, value, is_secret, is_protected,
                enabled, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      values: [
        variable.id,
        variable.collectionId,
        variable.environmentId,
        variable.key,
        variable.value,
        toFlag(variable.isSecret || variable.isProtected),
        toFlag(variable.isProtected),
        toFlag(variable.enabled),
        nowIso(),
      ],
    },
  ]);
}

export async function updateVariable(
  database: SqlDatabase,
  variable: VariableRecord,
): Promise<void> {
  await database.transaction([
    {
      query: `UPDATE variables SET key = ?, value = ?, is_secret = ?, is_protected = ?, enabled = ?,
                updated_at = ? WHERE id = ?`,
      values: [
        variable.key,
        variable.value,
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
