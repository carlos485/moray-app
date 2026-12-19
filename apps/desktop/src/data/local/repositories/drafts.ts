import type { SqlDatabase } from '../database';
import type { DraftRecord, EndpointRecord } from '../records';
import { nowIso, parseJson } from '../sql';

interface DraftRow {
  endpoint_id: string;
  collection_id: string;
  payload: string;
  base_rev: number;
  updated_at: string;
}

function toRecord(row: DraftRow): DraftRecord {
  return {
    endpointId: row.endpoint_id,
    collectionId: row.collection_id,
    endpoint: parseJson<EndpointRecord>(row.payload),
    baseRev: row.base_rev,
    updatedAt: row.updated_at,
  };
}

export async function putDraft(database: SqlDatabase, endpoint: EndpointRecord): Promise<void> {
  await database.transaction([
    {
      query: `INSERT INTO drafts (endpoint_id, collection_id, payload, base_rev, updated_at)
              VALUES (?, ?, ?, ?, ?)
              ON CONFLICT(endpoint_id) DO UPDATE SET payload = excluded.payload,
                updated_at = excluded.updated_at`,
      values: [
        endpoint.id,
        endpoint.collectionId,
        JSON.stringify(endpoint),
        endpoint.rev,
        nowIso(),
      ],
    },
  ]);
}

export async function listDrafts(
  database: SqlDatabase,
  collectionId: string,
): Promise<DraftRecord[]> {
  const rows = await database.select<DraftRow>(
    'SELECT endpoint_id, collection_id, payload, base_rev, updated_at FROM drafts WHERE collection_id = ?',
    [collectionId],
  );
  return rows.map(toRecord);
}

export async function deleteDraft(database: SqlDatabase, endpointId: string): Promise<void> {
  await database.transaction([
    { query: 'DELETE FROM drafts WHERE endpoint_id = ?', values: [endpointId] },
  ]);
}
