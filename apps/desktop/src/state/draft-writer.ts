import type { SqlDatabase } from '../data/local/database';
import { putDraft } from '../data/local/repositories/drafts';
import type { EndpointRecord } from '../data/local/records';

/** Drafts are persisted after 500 ms without typing (SPEC §4). */
export const DRAFT_WRITE_DELAY_MS = 500;

export interface DraftWriter {
  schedule: (endpoint: EndpointRecord) => void;
  /** Drops a pending write, e.g. because the draft was discarded or its endpoint deleted. */
  cancel: (endpointId: string) => void;
  /**
   * Persists every pending write now; call before reading drafts back from the database.
   * A write that fails is reported and stays pending, so the next flush retries it.
   */
  flush: () => Promise<void>;
  /** Edits not yet in SQLite: still waiting for their delay, or failed and waiting for a retry. */
  unsaved: () => EndpointRecord[];
}

interface PendingWrite {
  endpoint: EndpointRecord;
  /** `null` once the write failed: it waits for the next flush instead of a timer. */
  timer: ReturnType<typeof setTimeout> | null;
}

function reportWriteFailure(error: unknown): void {
  console.error(
    'Could not persist the endpoint draft; it is kept in memory and will be retried.',
    error,
  );
}

export function createDraftWriter(
  database: SqlDatabase,
  delayMs: number = DRAFT_WRITE_DELAY_MS,
): DraftWriter {
  const pending = new Map<string, PendingWrite>();

  const stopTimer = (entry: PendingWrite) => {
    if (entry.timer !== null) clearTimeout(entry.timer);
  };

  const write = async (endpointId: string) => {
    const entry = pending.get(endpointId);
    if (!entry) return;
    pending.delete(endpointId);
    stopTimer(entry);
    try {
      await putDraft(database, entry.endpoint);
    } catch (error) {
      // A newer edit may have been scheduled meanwhile; it already supersedes this one.
      if (!pending.has(endpointId)) pending.set(endpointId, { ...entry, timer: null });
      throw error;
    }
  };

  return {
    schedule: (endpoint) => {
      const previous = pending.get(endpoint.id);
      if (previous) stopTimer(previous);
      const timer = setTimeout(() => write(endpoint.id).catch(reportWriteFailure), delayMs);
      pending.set(endpoint.id, { endpoint, timer });
    },
    cancel: (endpointId) => {
      const entry = pending.get(endpointId);
      if (!entry) return;
      stopTimer(entry);
      pending.delete(endpointId);
    },
    flush: async () => {
      const results = await Promise.allSettled([...pending.keys()].map(write));
      results.forEach((result) => {
        if (result.status === 'rejected') reportWriteFailure(result.reason);
      });
    },
    unsaved: () => [...pending.values()].map((entry) => entry.endpoint),
  };
}
