import { toServerData } from './push-payload';
import { stableStringify } from './stable-json';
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
      // A secret is rejected when its variable has not reached the server yet; that is not a
      // reason to revert anything on this device, only to try again.
      return change.table === 'user_secret_values'
        ? { kind: 'retry', detail: result.detail ?? 'The variable is not on the server yet.' }
        : { kind: 'forbidden', detail: result.detail ?? 'Not allowed.' };
    case 'invalid':
      return { kind: 'retry', detail: result.detail ?? 'The server rejected this change.' };
  }
}
