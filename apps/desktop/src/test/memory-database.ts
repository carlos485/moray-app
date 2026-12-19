/// <reference types="node" />
import process from 'node:process';
import type { SQLInputValue } from 'node:sqlite';
import type { SqlDatabase, SqlStatement, SqlValue } from '../data/local/database';
import { migrate } from '../data/local/migrator';

// Vite cannot bundle `node:sqlite`, so it is loaded at runtime instead of imported.
const { DatabaseSync } = process.getBuiltinModule('node:sqlite');

function toInputs(values: SqlValue[] = []): SQLInputValue[] {
  return values;
}

/** In-memory SQLite with the same contract as the Tauri adapter, for repository tests. */
export function createMemoryDatabase(): SqlDatabase {
  const sqlite = new DatabaseSync(':memory:');

  return {
    select: <Row>(query: string, values?: SqlValue[]) =>
      Promise.resolve(sqlite.prepare(query).all(...toInputs(values)) as Row[]),
    transaction: (statements: SqlStatement[]) => {
      sqlite.exec('BEGIN');
      try {
        for (const { query, values } of statements) {
          sqlite.prepare(query).run(...toInputs(values));
        }
        sqlite.exec('COMMIT');
        return Promise.resolve();
      } catch (error) {
        sqlite.exec('ROLLBACK');
        return Promise.reject(error);
      }
    },
  };
}

export async function createMigratedDatabase(): Promise<SqlDatabase> {
  const database = createMemoryDatabase();
  await migrate(database);
  return database;
}
