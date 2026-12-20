import { beforeEach, describe, expect, it } from 'vitest';
import type { ImportedCollection } from '../../core/importers/types';
import { HttpMethod } from '../../core/model';
import { createMigratedDatabase } from '../../test/memory-database';
import type { SqlDatabase } from './database';
import { writeImportedCollection, writeImportedEnvironment } from './import-writer';
import { listCollections } from './repositories/collections';
import { listEndpoints } from './repositories/endpoints';
import { listEnvironments } from './repositories/environments';
import { listFolders } from './repositories/folders';
import { listVariables } from './repositories/variables';

const endpoint = (name: string) => ({
  name,
  method: HttpMethod.Get,
  url: `/${name}`,
  params: [],
  headers: [],
  body: { type: 'none' as const },
  auth: { type: 'inherit' as const },
  preScript: '',
  postScript: '',
});

const imported: ImportedCollection = {
  name: 'Tienda',
  description: 'desc',
  auth: { type: 'bearer', token: '{{token}}' },
  variables: [{ key: 'token', value: '', isSecret: true, enabled: true }],
  environments: [
    {
      name: 'Prod',
      baseUrl: 'https://a.test',
      variables: [{ key: 'tenant', value: 'acme', isSecret: false, enabled: true }],
    },
  ],
  endpoints: [endpoint('root')],
  folders: [
    {
      name: 'Productos',
      endpoints: [endpoint('listar'), endpoint('crear')],
      folders: [{ name: 'Admin', endpoints: [endpoint('borrar')], folders: [] }],
    },
  ],
};

describe('import writer', () => {
  let database: SqlDatabase;

  beforeEach(async () => {
    database = await createMigratedDatabase();
  });

  it('should_write_the_collection_with_folders_endpoints_environments_and_variables', async () => {
    const id = await writeImportedCollection(database, imported);

    expect(await listCollections(database)).toMatchObject([
      { id, name: 'Tienda', description: 'desc', auth: { type: 'bearer' } },
    ]);
    const folders = await listFolders(database, id);
    const productos = folders.find((folder) => folder.name === 'Productos');
    const admin = folders.find((folder) => folder.name === 'Admin');
    expect(admin?.parentId).toBe(productos?.id);
    const endpoints = await listEndpoints(database, id);
    expect(endpoints.map((candidate) => [candidate.name, candidate.folderId])).toEqual(
      expect.arrayContaining([
        ['root', null],
        ['listar', productos?.id],
        ['crear', productos?.id],
        ['borrar', admin?.id],
      ]),
    );
    expect((await listEnvironments(database, id))[0]).toMatchObject({
      name: 'Prod',
      baseUrl: 'https://a.test',
    });
    const variables = await listVariables(database, id);
    expect(variables.map((variable) => [variable.key, variable.environmentId === null])).toEqual(
      expect.arrayContaining([
        ['token', true],
        ['tenant', false],
      ]),
    );
  });

  it('should_keep_the_order_of_siblings', async () => {
    const id = await writeImportedCollection(database, imported);

    const folder = (await listFolders(database, id)).find(
      (candidate) => candidate.name === 'Productos',
    );
    const inFolder = (await listEndpoints(database, id))
      .filter((candidate) => candidate.folderId === folder?.id)
      .sort((a, b) => a.sortOrder - b.sortOrder);
    expect(inFolder.map((candidate) => candidate.name)).toEqual(['listar', 'crear']);
  });

  it('should_remove_the_partial_collection_when_writing_fails', async () => {
    const broken: ImportedCollection = {
      ...imported,
      endpoints: [{ ...endpoint('x'), name: undefined as unknown as string }],
    };

    await expect(writeImportedCollection(database, broken)).rejects.toBeDefined();

    expect(await listCollections(database)).toEqual([]);
  });

  it('should_add_an_environment_to_an_existing_collection', async () => {
    const id = await writeImportedCollection(database, imported);

    await writeImportedEnvironment(database, id, { name: 'QA', baseUrl: null, variables: [] }, 1);

    expect((await listEnvironments(database, id)).map((environment) => environment.name)).toEqual([
      'Prod',
      'QA',
    ]);
  });
});
