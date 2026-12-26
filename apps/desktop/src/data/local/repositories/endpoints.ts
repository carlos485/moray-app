import type { Auth, Body, HttpMethod, KeyValue, PathParam } from '../../../core/model';
import { prunePathParams } from '../../../core/url/path-params';
import type { SqlDatabase, SqlStatement } from '../database';
import type { EndpointRecord } from '../records';
import { NOT_DELETED, nowIso, parseJson, softDelete } from '../sql';

interface EndpointRow {
  id: string;
  collection_id: string;
  folder_id: string | null;
  name: string;
  method: string;
  url: string;
  params: string;
  path_params: string;
  headers: string;
  body: string;
  auth: string;
  pre_script: string;
  post_script: string;
  sort_order: number;
  rev: number;
}

const SELECT_COLUMNS = `id, collection_id, folder_id, name, method, url, params, headers, body, auth,
  pre_script, post_script, sort_order, rev, path_params`;

function toRecord(row: EndpointRow): EndpointRecord {
  const pathParams = parseJson<PathParam[]>(row.path_params);
  return {
    ...(pathParams.length > 0 && { pathParams }),
    id: row.id,
    collectionId: row.collection_id,
    folderId: row.folder_id,
    name: row.name,
    method: row.method as HttpMethod,
    url: row.url,
    params: parseJson<KeyValue[]>(row.params),
    headers: parseJson<KeyValue[]>(row.headers),
    body: parseJson<Body>(row.body),
    auth: parseJson<Auth>(row.auth),
    preScript: row.pre_script,
    postScript: row.post_script,
    sortOrder: row.sort_order,
    rev: row.rev,
  };
}

export async function listEndpoints(
  database: SqlDatabase,
  collectionId: string,
): Promise<EndpointRecord[]> {
  const rows = await database.select<EndpointRow>(
    `SELECT ${SELECT_COLUMNS} FROM endpoints
     WHERE collection_id = ? AND ${NOT_DELETED} ORDER BY sort_order, name COLLATE NOCASE`,
    [collectionId],
  );
  return rows.map(toRecord);
}

export async function getEndpoint(
  database: SqlDatabase,
  id: string,
): Promise<EndpointRecord | null> {
  const rows = await database.select<EndpointRow>(
    `SELECT ${SELECT_COLUMNS} FROM endpoints WHERE id = ? AND ${NOT_DELETED}`,
    [id],
  );
  return rows.length > 0 ? toRecord(rows[0]) : null;
}

export async function createEndpoint(
  database: SqlDatabase,
  endpoint: EndpointRecord,
): Promise<void> {
  await database.transaction([
    {
      query: `INSERT INTO endpoints (id, collection_id, folder_id, name, method, url, params, headers, body,
                auth, pre_script, post_script, sort_order, updated_at, path_params)
              VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      values: [
        endpoint.id,
        endpoint.collectionId,
        endpoint.folderId,
        endpoint.name,
        endpoint.method,
        endpoint.url,
        JSON.stringify(endpoint.params),
        JSON.stringify(endpoint.headers),
        JSON.stringify(endpoint.body),
        JSON.stringify(endpoint.auth),
        endpoint.preScript,
        endpoint.postScript,
        endpoint.sortOrder,
        nowIso(),
        JSON.stringify(endpoint.pathParams ?? []),
      ],
    },
  ]);
}

function updateStatement(endpoint: EndpointRecord): SqlStatement {
  return {
    query: `UPDATE endpoints SET folder_id = ?, name = ?, method = ?, url = ?, params = ?, headers = ?,
              body = ?, auth = ?, pre_script = ?, post_script = ?, sort_order = ?, updated_at = ?,
              path_params = ?
            WHERE id = ?`,
    values: [
      endpoint.folderId,
      endpoint.name,
      endpoint.method,
      endpoint.url,
      JSON.stringify(endpoint.params),
      JSON.stringify(endpoint.headers),
      JSON.stringify(endpoint.body),
      JSON.stringify(endpoint.auth),
      endpoint.preScript,
      endpoint.postScript,
      endpoint.sortOrder,
      nowIso(),
      // Values of segments no longer in the URL stay in the draft until here.
      JSON.stringify(prunePathParams(endpoint.url, endpoint.pathParams)),
      endpoint.id,
    ],
  };
}

/** Rewrites only the URL: used when a base URL takes over the host part of many endpoints. */
export function updateEndpointUrlStatement(id: string, url: string): SqlStatement {
  return {
    query: 'UPDATE endpoints SET url = ?, updated_at = ? WHERE id = ?',
    values: [url, nowIso(), id],
  };
}

/** Saving an endpoint turns its draft into the endpoint and removes the draft (SPEC §4). */
export async function saveEndpoint(database: SqlDatabase, endpoint: EndpointRecord): Promise<void> {
  await database.transaction([
    updateStatement(endpoint),
    { query: 'DELETE FROM drafts WHERE endpoint_id = ?', values: [endpoint.id] },
  ]);
}

export async function moveEndpoint(
  database: SqlDatabase,
  id: string,
  folderId: string | null,
  sortOrder: number,
): Promise<void> {
  await database.transaction([
    {
      query: 'UPDATE endpoints SET folder_id = ?, sort_order = ?, updated_at = ? WHERE id = ?',
      values: [folderId, sortOrder, nowIso(), id],
    },
  ]);
}

export async function deleteEndpoint(database: SqlDatabase, id: string): Promise<void> {
  await database.transaction([
    softDelete('endpoints', 'id', id, nowIso()),
    { query: 'DELETE FROM drafts WHERE endpoint_id = ?', values: [id] },
  ]);
}
