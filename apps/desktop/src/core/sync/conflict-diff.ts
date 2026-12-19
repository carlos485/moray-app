import { toServerData } from './push-payload';
import { stableStringify } from './stable-json';
import type { Row, SyncTable } from './types';

/** Bookkeeping columns: they always differ and tell the user nothing. */
const INTERNAL_COLUMNS = new Set([
  'id',
  'collection_id',
  'rev',
  'updated_at',
  'updated_by',
  'deleted_at',
  'owner_id',
]);
const MAX_DISPLAY_LENGTH = 240;

export interface FieldDifference {
  column: string;
  mine: unknown;
  theirs: unknown;
}

/** Columns whose value differs between the local payload and the server row. */
export function diffRows(table: SyncTable, mine: Row, theirs: Row): FieldDifference[] {
  const local = toServerData(table, mine);
  return Object.keys(local)
    .filter((column) => !INTERNAL_COLUMNS.has(column))
    .filter((column) => stableStringify(local[column]) !== stableStringify(theirs[column]))
    .map((column) => ({ column, mine: local[column], theirs: theirs[column] }));
}

/** What to call a row in messages: its name, else its key, else a short id. */
export function rowLabel(row: Row): string {
  const label = row.name ?? row.key ?? String(row.id ?? '').slice(0, 8);
  return String(label);
}

export function formatValue(value: unknown): string {
  if (value === null || value === undefined) return '—';
  const text = typeof value === 'string' ? value : JSON.stringify(value, null, 1);
  return text.length > MAX_DISPLAY_LENGTH ? `${text.slice(0, MAX_DISPLAY_LENGTH)}…` : text;
}
