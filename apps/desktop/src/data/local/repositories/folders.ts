import { LocalDataError } from '../errors';
import type { SqlDatabase, SqlStatement } from '../database';
import type { FolderRecord } from '../records';
import { NOT_DELETED, nowIso, softDelete } from '../sql';

interface FolderRow {
  id: string;
  collection_id: string;
  parent_id: string | null;
  name: string;
  sort_order: number;
}

function toRecord(row: FolderRow): FolderRecord {
  return {
    id: row.id,
    collectionId: row.collection_id,
    parentId: row.parent_id,
    name: row.name,
    sortOrder: row.sort_order,
  };
}

export async function listFolders(
  database: SqlDatabase,
  collectionId: string,
): Promise<FolderRecord[]> {
  const rows = await database.select<FolderRow>(
    `SELECT id, collection_id, parent_id, name, sort_order FROM folders
     WHERE collection_id = ? AND ${NOT_DELETED} ORDER BY sort_order, name COLLATE NOCASE`,
    [collectionId],
  );
  return rows.map(toRecord);
}

export async function createFolder(database: SqlDatabase, folder: FolderRecord): Promise<void> {
  await database.transaction([
    {
      query: `INSERT INTO folders (id, collection_id, parent_id, name, sort_order, updated_at)
              VALUES (?, ?, ?, ?, ?, ?)`,
      values: [
        folder.id,
        folder.collectionId,
        folder.parentId,
        folder.name,
        folder.sortOrder,
        nowIso(),
      ],
    },
  ]);
}

export async function renameFolder(database: SqlDatabase, id: string, name: string): Promise<void> {
  await database.transaction([
    {
      query: 'UPDATE folders SET name = ?, updated_at = ? WHERE id = ?',
      values: [name, nowIso(), id],
    },
  ]);
}

export function collectDescendantFolderIds(folders: FolderRecord[], rootId: string): string[] {
  const found = [rootId];
  for (let index = 0; index < found.length; index += 1) {
    for (const folder of folders) {
      if (folder.parentId === found[index]) found.push(folder.id);
    }
  }
  return found;
}

export async function moveFolder(
  database: SqlDatabase,
  folder: FolderRecord,
  parentId: string | null,
  sortOrder: number,
): Promise<void> {
  if (parentId !== null) {
    const siblings = await listFolders(database, folder.collectionId);
    if (collectDescendantFolderIds(siblings, folder.id).includes(parentId)) {
      throw new LocalDataError('A folder cannot be moved into itself or one of its subfolders.');
    }
  }
  await database.transaction([
    {
      query: 'UPDATE folders SET parent_id = ?, sort_order = ?, updated_at = ? WHERE id = ?',
      values: [parentId, sortOrder, nowIso(), folder.id],
    },
  ]);
}

/** Deletes the folder with its subfolders and every endpoint inside them. */
export async function deleteFolder(database: SqlDatabase, folder: FolderRecord): Promise<void> {
  const folders = await listFolders(database, folder.collectionId);
  const ids = collectDescendantFolderIds(folders, folder.id);
  const timestamp = nowIso();
  const statements: SqlStatement[] = ids.flatMap((id) => [
    softDelete('folders', 'id', id, timestamp),
    softDelete('endpoints', 'folder_id', id, timestamp),
    {
      query: `DELETE FROM drafts WHERE endpoint_id IN (SELECT id FROM endpoints WHERE folder_id = ?)`,
      values: [id],
    },
  ]);
  await database.transaction(statements);
}
