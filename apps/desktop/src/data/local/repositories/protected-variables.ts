import type { SqlDatabase } from '../database';

export interface ProtectedVariable {
  id: string;
  key: string;
  /** `null` for a personal variable. */
  collectionId: string | null;
  collectionName: string | null;
  environmentId: string | null;
  environmentName: string | null;
}

/** Every variable whose value the vault protects, in collections and personal ones. */
export function listProtectedVariables(database: SqlDatabase): Promise<ProtectedVariable[]> {
  return database.select<ProtectedVariable>(
    `SELECT v.id AS id, v.key AS key, c.id AS collectionId, c.name AS collectionName,
            e.id AS environmentId, e.name AS environmentName
       FROM variables v
       JOIN collections c ON c.id = v.collection_id AND c.deleted_at IS NULL
       LEFT JOIN environments e ON e.id = v.environment_id
      WHERE v.is_protected = 1 AND v.deleted_at IS NULL AND e.deleted_at IS NULL
      UNION ALL
     SELECT id, key, NULL, NULL, NULL, NULL
       FROM custom_variables
      WHERE is_protected = 1 AND deleted_at IS NULL
      ORDER BY collectionName, environmentName, key`,
  );
}
