import { invoke } from '@tauri-apps/api/core';
import Database from '@tauri-apps/plugin-sql';
import type { SqlDatabase, SqlStatement, SqlValue } from './database';

const SQLITE_SCHEME = 'sqlite:';
const TRANSACTION_COMMAND = 'db_transaction';

export async function openTauriDatabase(fileName: string): Promise<SqlDatabase> {
  const path = `${SQLITE_SCHEME}${fileName}`;
  const database = await Database.load(path);

  return {
    select: <Row>(query: string, values: SqlValue[] = []) => database.select<Row[]>(query, values),
    transaction: async (statements: SqlStatement[]) => {
      await invoke(TRANSACTION_COMMAND, { db: path, statements });
    },
  };
}
