import { describe, expect, it } from 'vitest';
import { createMemoryDatabase } from '../../test/memory-database';
import { migrate, type Migration } from './migrator';

const tables = (database: ReturnType<typeof createMemoryDatabase>) =>
  database
    .select<{ name: string }>("SELECT name FROM sqlite_master WHERE type = 'table' ORDER BY name")
    .then((rows) => rows.map((row) => row.name));

describe('migrate', () => {
  it('should_create_the_schema_and_record_the_version_when_database_is_empty', async () => {
    const database = createMemoryDatabase();

    const applied = await migrate(database);

    expect(applied).toEqual([1, 2, 3, 4, 5, 6, 7]);
    expect(await tables(database)).toEqual(
      expect.arrayContaining([
        'collections',
        'folders',
        'endpoints',
        'environments',
        'variables',
        'custom_variables',
        'custom_variable_targets',
        'drafts',
        'ui_state',
        'outbox',
        'sync_state',
        'conflict_log',
        'schema_migrations',
      ]),
    );
  });

  it('should_apply_nothing_when_run_twice', async () => {
    const database = createMemoryDatabase();
    await migrate(database);

    expect(await migrate(database)).toEqual([]);
  });

  it('should_apply_only_pending_migrations_in_version_order', async () => {
    const database = createMemoryDatabase();
    const first: Migration = { version: 1, name: 'a', statements: ['CREATE TABLE a (id TEXT)'] };
    const third: Migration = { version: 3, name: 'c', statements: ['CREATE TABLE c (id TEXT)'] };
    const second: Migration = { version: 2, name: 'b', statements: ['CREATE TABLE b (id TEXT)'] };
    await migrate(database, [first]);

    const applied = await migrate(database, [third, first, second]);

    expect(applied).toEqual([2, 3]);
  });

  it('should_roll_back_a_failing_migration_and_not_record_it', async () => {
    const database = createMemoryDatabase();
    const broken: Migration = {
      version: 1,
      name: 'broken',
      statements: ['CREATE TABLE ok (id TEXT)', 'CREATE TABLE ok (id TEXT)'],
    };

    await expect(migrate(database, [broken])).rejects.toThrow();

    expect(await tables(database)).not.toContain('ok');
    expect(await database.select('SELECT version FROM schema_migrations')).toEqual([]);
  });
});
