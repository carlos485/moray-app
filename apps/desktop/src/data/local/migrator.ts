import type { SqlDatabase, SqlStatement } from './database';
import { initialMigration } from './migrations/001-initial';
import { syncMigration } from './migrations/002-sync';
import { secretValuesMigration } from './migrations/003-secret-values';
import { protectedValuesMigration } from './migrations/004-protected-values';
import { collectionColorMigration } from './migrations/005-collection-color';
import { environmentColorMigration } from './migrations/006-environment-color';
import { pathParamsMigration } from './migrations/007-path-params';

export interface Migration {
  version: number;
  name: string;
  statements: string[];
}

export const MIGRATIONS: Migration[] = [
  initialMigration,
  syncMigration,
  secretValuesMigration,
  protectedValuesMigration,
  collectionColorMigration,
  environmentColorMigration,
  pathParamsMigration,
];

const CREATE_MIGRATIONS_TABLE = `CREATE TABLE IF NOT EXISTS schema_migrations (
  version INTEGER PRIMARY KEY,
  name TEXT NOT NULL,
  applied_at TEXT NOT NULL
)`;

async function appliedVersions(database: SqlDatabase): Promise<Set<number>> {
  const rows = await database.select<{ version: number }>('SELECT version FROM schema_migrations');
  return new Set(rows.map((row) => row.version));
}

function toStatements(migration: Migration): SqlStatement[] {
  return [
    ...migration.statements.map((query) => ({ query })),
    {
      query: 'INSERT INTO schema_migrations (version, name, applied_at) VALUES (?, ?, ?)',
      values: [migration.version, migration.name, new Date().toISOString()],
    },
  ];
}

/** Applies pending migrations in version order; each one is atomic. Returns the versions applied. */
export async function migrate(
  database: SqlDatabase,
  migrations: Migration[] = MIGRATIONS,
): Promise<number[]> {
  await database.transaction([{ query: CREATE_MIGRATIONS_TABLE }]);
  const applied = await appliedVersions(database);
  const pending = migrations
    .filter((migration) => !applied.has(migration.version))
    .sort((a, b) => a.version - b.version);

  for (const migration of pending) {
    await database.transaction(toStatements(migration));
  }
  return pending.map((migration) => migration.version);
}
