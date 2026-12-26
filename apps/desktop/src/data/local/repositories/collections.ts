import {
  DEFAULT_COLLECTION_COLOR,
  parseCollectionColor,
  type CollectionColor,
} from '../../../core/collections/collection-color';
import type { Auth } from '../../../core/model';
import type { SqlDatabase } from '../database';
import type { CollectionRecord } from '../records';
import { NOT_DELETED, nowIso, parseJson, softDelete } from '../sql';

interface CollectionRow {
  id: string;
  name: string;
  description: string;
  color: string;
  auth: string;
  rev: number;
}

/** ASCII unit separator: it cannot appear in an environment name a person typed. */
const NAME_SEPARATOR = '\u001f';
const DEFAULT_COLLECTION_AUTH: Auth = { type: 'none' };
const SOFT_DELETED_WITH_COLLECTION = ['folders', 'endpoints', 'environments', 'variables'];

function toRecord(row: CollectionRow): CollectionRecord {
  return {
    id: row.id,
    name: row.name,
    description: row.description,
    color: parseCollectionColor(row.color),
    auth: parseJson<Auth>(row.auth),
    rev: row.rev,
  };
}

export interface NewCollection {
  id: string;
  name: string;
  description?: string;
  color?: CollectionColor;
  auth?: Auth;
}

export async function createCollection(database: SqlDatabase, input: NewCollection): Promise<void> {
  await database.transaction([
    {
      query: `INSERT INTO collections (id, name, description, color, auth, updated_at) VALUES (?, ?, ?, ?, ?, ?)`,
      values: [
        input.id,
        input.name,
        input.description ?? '',
        input.color ?? DEFAULT_COLLECTION_COLOR,
        JSON.stringify(input.auth ?? DEFAULT_COLLECTION_AUTH),
        nowIso(),
      ],
    },
  ]);
}

export async function listCollections(database: SqlDatabase): Promise<CollectionRecord[]> {
  const rows = await database.select<CollectionRow>(
    `SELECT id, name, description, color, auth, rev FROM collections WHERE ${NOT_DELETED} ORDER BY name COLLATE NOCASE`,
  );
  return rows.map(toRecord);
}

export async function getCollection(
  database: SqlDatabase,
  id: string,
): Promise<CollectionRecord | null> {
  const rows = await database.select<CollectionRow>(
    `SELECT id, name, description, color, auth, rev FROM collections WHERE id = ? AND ${NOT_DELETED}`,
    [id],
  );
  return rows.length > 0 ? toRecord(rows[0]) : null;
}

export interface CollectionSummary {
  id: string;
  endpointCount: number;
  environmentCount: number;
  /** In the order the collection lists them. */
  environmentNames: string[];
  /** The latest change to the collection or to any of its endpoints. */
  updatedAt: string;
}

interface SummaryRow {
  id: string;
  endpoint_count: number;
  environment_count: number;
  environment_names: string | null;
  updated_at: string;
}

/** What the collection picker shows next to each name, without loading every collection. */
export async function listCollectionSummaries(database: SqlDatabase): Promise<CollectionSummary[]> {
  const rows = await database.select<SummaryRow>(
    `SELECT c.id,
       (SELECT COUNT(*) FROM endpoints e WHERE e.collection_id = c.id AND e.deleted_at IS NULL)
         AS endpoint_count,
       (SELECT COUNT(*) FROM environments v WHERE v.collection_id = c.id AND v.deleted_at IS NULL)
         AS environment_count,
       (SELECT group_concat(name, char(31)) FROM (
          SELECT v.name FROM environments v
          WHERE v.collection_id = c.id AND v.deleted_at IS NULL ORDER BY v.sort_order, v.rowid
        )) AS environment_names,
       MAX(c.updated_at, COALESCE(
         (SELECT MAX(e.updated_at) FROM endpoints e WHERE e.collection_id = c.id), c.updated_at
       )) AS updated_at
     FROM collections c WHERE c.deleted_at IS NULL`,
  );
  return rows.map((row) => ({
    id: row.id,
    endpointCount: row.endpoint_count,
    environmentCount: row.environment_count,
    environmentNames: row.environment_names ? row.environment_names.split(NAME_SEPARATOR) : [],
    updatedAt: row.updated_at,
  }));
}

export type CollectionPatch = Partial<
  Pick<CollectionRecord, 'name' | 'description' | 'color' | 'auth'>
>;

export async function updateCollection(
  database: SqlDatabase,
  id: string,
  patch: CollectionPatch,
): Promise<void> {
  const current = await getCollection(database, id);
  if (!current) return;
  const next = { ...current, ...patch };
  await database.transaction([
    {
      query:
        'UPDATE collections SET name = ?, description = ?, color = ?, auth = ?, updated_at = ? WHERE id = ?',
      values: [next.name, next.description, next.color, JSON.stringify(next.auth), nowIso(), id],
    },
  ]);
}

export async function deleteCollection(database: SqlDatabase, id: string): Promise<void> {
  const timestamp = nowIso();
  await database.transaction([
    softDelete('collections', 'id', id, timestamp),
    ...SOFT_DELETED_WITH_COLLECTION.map((table) =>
      softDelete(table, 'collection_id', id, timestamp),
    ),
    { query: 'DELETE FROM drafts WHERE collection_id = ?', values: [id] },
  ]);
}
