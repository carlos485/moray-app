import type { SqlStatement } from './database';

export const NOT_DELETED = 'deleted_at IS NULL';

export function nowIso(): string {
  return new Date().toISOString();
}

export function newId(): string {
  return crypto.randomUUID();
}

export function toFlag(value: boolean): number {
  return value ? 1 : 0;
}

export function toBoolean(flag: number): boolean {
  return flag === 1;
}

export function parseJson<Value>(text: string): Value {
  return JSON.parse(text) as Value;
}

/** Logical delete (SPEC §1): rows stay so deletions can be synced later. */
export function softDelete(
  table: string,
  column: string,
  value: string,
  timestamp: string,
): SqlStatement {
  return {
    query: `UPDATE ${table} SET deleted_at = ?, updated_at = ? WHERE ${column} = ? AND ${NOT_DELETED}`,
    values: [timestamp, timestamp, value],
  };
}
