import { DEFAULT_ENVIRONMENT_COLOR } from '../../core/collections/collection-color';
import type {
  ImportedCollection,
  ImportedEndpoint,
  ImportedEnvironment,
  ImportedFolder,
  ImportedVariable,
} from '../../core/importers/types';
import type { SqlDatabase } from './database';
import { createCollection, deleteCollection } from './repositories/collections';
import { createEndpoint } from './repositories/endpoints';
import { createEnvironment } from './repositories/environments';
import { createFolder } from './repositories/folders';
import { createVariable } from './repositories/variables';
import { newId } from './sql';

async function writeVariables(
  database: SqlDatabase,
  collectionId: string,
  environmentId: string | null,
  variables: ImportedVariable[],
): Promise<void> {
  for (const variable of variables) {
    await createVariable(database, {
      id: variable.id ?? newId(),
      collectionId,
      environmentId,
      key: variable.key,
      value: variable.value,
      isSecret: variable.isSecret || Boolean(variable.isProtected),
      isProtected: variable.isProtected ?? false,
      sealed: variable.sealed ?? null,
      enabled: variable.enabled,
    });
  }
}

export async function writeImportedEnvironment(
  database: SqlDatabase,
  collectionId: string,
  environment: ImportedEnvironment,
  sortOrder: number,
): Promise<string> {
  const id = newId();
  await createEnvironment(database, {
    id,
    collectionId,
    name: environment.name,
    baseUrl: environment.baseUrl,
    color: DEFAULT_ENVIRONMENT_COLOR,
    auth: null,
    sortOrder,
  });
  await writeVariables(database, collectionId, id, environment.variables);
  return id;
}

export async function writeImportedEndpoint(
  database: SqlDatabase,
  collectionId: string,
  folderId: string | null,
  endpoint: ImportedEndpoint,
  sortOrder: number,
): Promise<string> {
  const id = newId();
  await createEndpoint(database, { ...endpoint, id, collectionId, folderId, sortOrder, rev: 0 });
  return id;
}

async function writeFolders(
  database: SqlDatabase,
  collectionId: string,
  parentId: string | null,
  folders: ImportedFolder[],
): Promise<void> {
  for (const [index, folder] of folders.entries()) {
    const id = newId();
    await createFolder(database, {
      id,
      collectionId,
      parentId,
      name: folder.name,
      sortOrder: index,
    });
    await writeContent(database, collectionId, id, folder);
  }
}

async function writeContent(
  database: SqlDatabase,
  collectionId: string,
  folderId: string | null,
  content: Pick<ImportedFolder, 'folders' | 'endpoints'>,
): Promise<void> {
  for (const [index, endpoint] of content.endpoints.entries()) {
    await writeImportedEndpoint(database, collectionId, folderId, endpoint, index);
  }
  await writeFolders(database, collectionId, folderId, content.folders);
}

/** Creates the whole collection; if anything fails halfway, the partial collection is removed. */
export async function writeImportedCollection(
  database: SqlDatabase,
  imported: ImportedCollection,
): Promise<string> {
  const collectionId = newId();
  await createCollection(database, {
    id: collectionId,
    name: imported.name,
    description: imported.description,
    color: imported.color,
    auth: imported.auth,
  });
  try {
    await writeVariables(database, collectionId, null, imported.variables);
    for (const [index, environment] of imported.environments.entries()) {
      await writeImportedEnvironment(database, collectionId, environment, index);
    }
    await writeContent(database, collectionId, null, imported);
  } catch (error) {
    await deleteCollection(database, collectionId);
    throw error;
  }
  return collectionId;
}
