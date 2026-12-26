import { parseCollectionColor } from '../../../core/collections/collection-color';
import type { Auth } from '../../../core/model';
import { normalizeBaseUrl } from '../../../core/url/url';
import type { SqlDatabase, SqlStatement } from '../database';
import type { EnvironmentRecord } from '../records';
import { NOT_DELETED, nowIso, parseJson, softDelete } from '../sql';

interface EnvironmentRow {
  id: string;
  collection_id: string;
  name: string;
  base_url: string | null;
  color: string;
  auth: string | null;
  sort_order: number;
}

function toRecord(row: EnvironmentRow): EnvironmentRecord {
  return {
    id: row.id,
    collectionId: row.collection_id,
    name: row.name,
    baseUrl: row.base_url,
    color: parseCollectionColor(row.color),
    auth: row.auth === null ? null : parseJson<Auth>(row.auth),
    sortOrder: row.sort_order,
  };
}

/** SPEC §6.1: an empty base URL means "none"; otherwise the trailing slash is dropped. */
function storedBaseUrl(baseUrl: string | null): string | null {
  const normalized = normalizeBaseUrl(baseUrl ?? '');
  return normalized === '' ? null : normalized;
}

function storedAuth(auth: Auth | null): string | null {
  return auth === null ? null : JSON.stringify(auth);
}

export async function listEnvironments(
  database: SqlDatabase,
  collectionId: string,
): Promise<EnvironmentRecord[]> {
  const rows = await database.select<EnvironmentRow>(
    `SELECT id, collection_id, name, base_url, color, auth, sort_order FROM environments
     WHERE collection_id = ? AND ${NOT_DELETED} ORDER BY sort_order, name COLLATE NOCASE`,
    [collectionId],
  );
  return rows.map(toRecord);
}

export function createEnvironmentStatement(environment: EnvironmentRecord): SqlStatement {
  return {
    query: `INSERT INTO environments (id, collection_id, name, base_url, color, auth, sort_order, updated_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    values: [
      environment.id,
      environment.collectionId,
      environment.name,
      storedBaseUrl(environment.baseUrl),
      environment.color,
      storedAuth(environment.auth),
      environment.sortOrder,
      nowIso(),
    ],
  };
}

export async function createEnvironment(
  database: SqlDatabase,
  environment: EnvironmentRecord,
): Promise<void> {
  await database.transaction([createEnvironmentStatement(environment)]);
}

export async function updateEnvironment(
  database: SqlDatabase,
  environment: EnvironmentRecord,
): Promise<void> {
  await database.transaction([
    {
      query: `UPDATE environments SET name = ?, base_url = ?, color = ?, auth = ?, sort_order = ?, updated_at = ?
              WHERE id = ?`,
      values: [
        environment.name,
        storedBaseUrl(environment.baseUrl),
        environment.color,
        storedAuth(environment.auth),
        environment.sortOrder,
        nowIso(),
        environment.id,
      ],
    },
  ]);
}

export async function deleteEnvironment(database: SqlDatabase, id: string): Promise<void> {
  const timestamp = nowIso();
  await database.transaction([
    softDelete('environments', 'id', id, timestamp),
    softDelete('variables', 'environment_id', id, timestamp),
  ]);
}
