import type { SqlDatabase } from '../database';
import { parseJson } from '../sql';

export async function getUiState<Value>(database: SqlDatabase, key: string): Promise<Value | null> {
  const rows = await database.select<{ value: string }>(
    'SELECT value FROM ui_state WHERE key = ?',
    [key],
  );
  return rows.length > 0 ? parseJson<Value>(rows[0].value) : null;
}

export async function setUiState<Value>(
  database: SqlDatabase,
  key: string,
  value: Value,
): Promise<void> {
  await database.transaction([
    {
      query: `INSERT INTO ui_state (key, value) VALUES (?, ?)
              ON CONFLICT(key) DO UPDATE SET value = excluded.value`,
      values: [key, JSON.stringify(value)],
    },
  ]);
}
