import { toServerData } from './push-payload';
import type { PendingChange, PushResult, Row } from './types';

/** Tables whose conflicts the user resolves; for the rest the server wins (SPEC §12.4). */
const USER_RESOLVED_TABLES: readonly string[] = ['endpoints'];

export type ConflictReason = 'edited-on-server' | 'deleted-on-server';

export type PushAction =
  | { kind: 'applied'; rev: number | null }
  | { kind: 'server-wins'; serverRow: Row }
  | { kind: 'needs-resolution'; serverRow: Row; reason: ConflictReason }
  | { kind: 'forbidden'; detail: string }
  | { kind: 'retry'; detail: string };

function stableStringify(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(stableStringify).join(',')}]`;
  if (value !== null && typeof value === 'object') {
    const entries = Object.entries(value as Row)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([key, entry]) => `${JSON.stringify(key)}:${stableStringify(entry)}`);
    return `{${entries.join(',')}}`;
  }
  return JSON.stringify(value) ?? 'null';
}

/** True when the server already holds exactly what this change would write, e.g. the reply to an
 * earlier attempt got lost. Timestamps are compared by presence: both sides stamp their own. */
export function serverHasChange(change: PendingChange, serverRow: Row): boolean {
  const local = toServerData(change.table, change.payload);
  return Object.entries(local).every(([column, value]) =>
    column === 'deleted_at'
      ? (value === null) === (serverRow[column] === null || serverRow[column] === undefined)
      : stableStringify(value) === stableStringify(serverRow[column]),
  );
}

function resolveConflict(change: PendingChange, serverRow: Row): PushAction {
  if (serverHasChange(change, serverRow)) {
    return { kind: 'applied', rev: Number(serverRow.rev) };
  }
  if (!USER_RESOLVED_TABLES.includes(change.table)) return { kind: 'server-wins', serverRow };
  return {
    kind: 'needs-resolution',
    serverRow,
    reason: serverRow.deleted_at ? 'deleted-on-server' : 'edited-on-server',
  };
}

/** What to do with an outbox entry given the server's verdict on it. */
export function interpretResult(change: PendingChange, result: PushResult | undefined): PushAction {
  if (!result) return { kind: 'retry', detail: 'The server sent no result for this change.' };
  switch (result.status) {
    case 'applied':
      return { kind: 'applied', rev: result.rev ?? null };
    case 'conflict':
      return result.server_row
        ? resolveConflict(change, result.server_row)
        : { kind: 'retry', detail: 'Conflict reported without the server row.' };
    case 'forbidden':
      return { kind: 'forbidden', detail: result.detail ?? 'Not allowed.' };
    case 'invalid':
      return { kind: 'retry', detail: result.detail ?? 'The server rejected this change.' };
  }
}
