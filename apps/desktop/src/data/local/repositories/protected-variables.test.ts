import { describe, expect, it } from 'vitest';
import { createMigratedDatabase } from '../../../test/memory-database';
import { createCollection } from './collections';
import { listProtectedVariables } from './protected-variables';
import { createVariable } from './variables';

describe('listProtectedVariables', () => {
  it('should_list_only_the_protected_ones_with_their_place', async () => {
    const database = await createMigratedDatabase();
    await createCollection(database, { id: 'c1', name: 'Pagos' });
    for (const [id, isProtected] of [
      ['secret', true],
      ['plain', false],
    ] as const) {
      await createVariable(database, {
        id,
        collectionId: 'c1',
        environmentId: null,
        key: id,
        value: '',
        isSecret: isProtected,
        isProtected,
        enabled: true,
      });
    }

    expect(await listProtectedVariables(database)).toEqual([
      expect.objectContaining({ id: 'secret', collectionName: 'Pagos', environmentName: null }),
    ]);
  });
});
