import type { CustomTarget, CustomVariable } from '../../../core/variables/types';
import type { SqlDatabase, SqlStatement } from '../database';
import { toSealed, toStoredValue } from '../sealed-columns';
import { NOT_DELETED, newId, nowIso, softDelete, toBoolean, toFlag } from '../sql';

interface CustomVariableRow {
  id: string;
  key: string;
  value: string;
  is_secret: number;
  is_protected: number;
  enabled: number;
  value_ciphertext: string | null;
  nonce: string | null;
}

interface TargetRow {
  custom_variable_id: string;
  kind: CustomTarget['kind'];
  collection_id: string | null;
  environment_id: string | null;
}

function toTarget(row: TargetRow): CustomTarget {
  switch (row.kind) {
    case 'all':
      return { kind: 'all' };
    case 'collection':
      return { kind: 'collection', collectionId: row.collection_id ?? '' };
    case 'environment':
      return {
        kind: 'environment',
        collectionId: row.collection_id ?? '',
        environmentId: row.environment_id ?? '',
      };
  }
}

function targetStatement(
  variableId: string,
  target: CustomTarget,
  timestamp: string,
): SqlStatement {
  return {
    query: `INSERT INTO custom_variable_targets (id, custom_variable_id, kind, collection_id, environment_id,
              updated_at) VALUES (?, ?, ?, ?, ?, ?)`,
    values: [
      newId(),
      variableId,
      target.kind,
      target.kind === 'all' ? null : target.collectionId,
      target.kind === 'environment' ? target.environmentId : null,
      timestamp,
    ],
  };
}

export async function listCustomVariables(database: SqlDatabase): Promise<CustomVariable[]> {
  const variables = await database.select<CustomVariableRow>(
    `SELECT id, key, value, value_ciphertext, nonce, is_secret, is_protected, enabled FROM custom_variables
     WHERE ${NOT_DELETED} ORDER BY key COLLATE NOCASE`,
  );
  const targets = await database.select<TargetRow>(
    `SELECT custom_variable_id, kind, collection_id, environment_id FROM custom_variable_targets
     WHERE ${NOT_DELETED}`,
  );
  return variables.map((row) => ({
    id: row.id,
    key: row.key,
    value: row.value,
    isSecret: toBoolean(row.is_secret),
    isProtected: toBoolean(row.is_protected),
    sealed: toSealed(row.value_ciphertext, row.nonce),
    enabled: toBoolean(row.enabled),
    targets: targets.filter((target) => target.custom_variable_id === row.id).map(toTarget),
  }));
}

export async function createCustomVariable(
  database: SqlDatabase,
  variable: CustomVariable,
): Promise<void> {
  const timestamp = nowIso();
  const stored = toStoredValue(variable);
  await database.transaction([
    {
      query: `INSERT INTO custom_variables (id, key, value, value_ciphertext, nonce, is_secret, is_protected,
                enabled, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      values: [
        variable.id,
        variable.key,
        stored.value,
        stored.valueCiphertext,
        stored.nonce,
        toFlag(variable.isSecret || variable.isProtected),
        toFlag(variable.isProtected),
        toFlag(variable.enabled),
        timestamp,
      ],
    },
    ...variable.targets.map((target) => targetStatement(variable.id, target, timestamp)),
  ]);
}

/** Replaces the variable and its whole target list. */
export async function updateCustomVariable(
  database: SqlDatabase,
  variable: CustomVariable,
): Promise<void> {
  const timestamp = nowIso();
  const stored = toStoredValue(variable);
  await database.transaction([
    {
      query: `UPDATE custom_variables SET key = ?, value = ?, value_ciphertext = ?, nonce = ?, is_secret = ?,
                is_protected = ?, enabled = ?, updated_at = ? WHERE id = ?`,
      values: [
        variable.key,
        stored.value,
        stored.valueCiphertext,
        stored.nonce,
        toFlag(variable.isSecret || variable.isProtected),
        toFlag(variable.isProtected),
        toFlag(variable.enabled),
        timestamp,
        variable.id,
      ],
    },
    softDelete('custom_variable_targets', 'custom_variable_id', variable.id, timestamp),
    ...variable.targets.map((target) => targetStatement(variable.id, target, timestamp)),
  ]);
}

export async function deleteCustomVariable(database: SqlDatabase, id: string): Promise<void> {
  const timestamp = nowIso();
  await database.transaction([
    softDelete('custom_variables', 'id', id, timestamp),
    softDelete('custom_variable_targets', 'custom_variable_id', id, timestamp),
  ]);
}
