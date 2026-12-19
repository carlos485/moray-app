import type { SqlDatabase } from '../data/local/database';
import { putDraft } from '../data/local/repositories/drafts';
import type { EndpointRecord } from '../data/local/records';

/** Drafts are persisted after 500 ms without typing (SPEC §4). */
export const DRAFT_WRITE_DELAY_MS = 500;

export interface DraftWriter {
  schedule: (endpoint: EndpointRecord) => void;
  /** Drops a pending write, e.g. because the draft was discarded or its endpoint deleted. */
  cancel: (endpointId: string) => void;
  /** Persists every pending write now; call before reading drafts back from the database. */
  flush: () => Promise<void>;
}

interface PendingWrite {
  endpoint: EndpointRecord;
  timer: ReturnType<typeof setTimeout>;
}

function reportWriteFailure(error: unknown): void {
  console.error('Could not persist the endpoint draft; it is kept in memory only.', error);
}

export function createDraftWriter(
  database: SqlDatabase,
  delayMs: number = DRAFT_WRITE_DELAY_MS,
): DraftWriter {
  const pending = new Map<string, PendingWrite>();

  const write = async (endpointId: string) => {
    const entry = pending.get(endpointId);
    if (!entry) return;
    pending.delete(endpointId);
    clearTimeout(entry.timer);
    await putDraft(database, entry.endpoint);
  };

  return {
    schedule: (endpoint) => {
      const previous = pending.get(endpoint.id);
      if (previous) clearTimeout(previous.timer);
      const timer = setTimeout(() => write(endpoint.id).catch(reportWriteFailure), delayMs);
      pending.set(endpoint.id, { endpoint, timer });
    },
    cancel: (endpointId) => {
      const entry = pending.get(endpointId);
      if (!entry) return;
      clearTimeout(entry.timer);
      pending.delete(endpointId);
    },
    flush: async () => {
      await Promise.all([...pending.keys()].map(write));
    },
  };
}
