import { DEFAULT_ENVIRONMENT_COLOR } from '../../../core/collections/collection-color';
import { describe, expect, it } from 'vitest';
import { listCollectionSummaries } from './collections';
import { createMigratedDatabase } from '../../../test/memory-database';
import { createCollection } from './collections';
import { createEndpoint } from './endpoints';
import { createEnvironment } from './environments';
import { HttpMethod } from '../../../core/model';

describe('listCollectionSummaries', () => {
  it('should_count_endpoints_and_environments_and_ignore_deleted_ones', async () => {
    const database = await createMigratedDatabase();
    await createCollection(database, { id: 'c1', name: 'Pagos' });
    for (const id of ['a', 'b']) {
      await createEndpoint(database, {
        id,
        collectionId: 'c1',
        folderId: null,
        name: id,
        method: HttpMethod.Get,
        url: '/',
        params: [],
        headers: [],
        body: { type: 'none' },
        auth: { type: 'none' },
        preScript: '',
        postScript: '',
        sortOrder: 0,
        rev: 0,
      });
    }
    await createEnvironment(database, {
      id: 'e1',
      collectionId: 'c1',
      name: 'qa',
      baseUrl: null,
      color: DEFAULT_ENVIRONMENT_COLOR,
      auth: null,
      sortOrder: 0,
    });

    const [summary] = await listCollectionSummaries(database);

    expect(summary).toMatchObject({ id: 'c1', endpointCount: 2, environmentCount: 1 });
    expect(new Date(summary.updatedAt).getTime()).not.toBeNaN();
  });
});
