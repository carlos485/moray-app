import { useCallback, useEffect, useState, useSyncExternalStore } from 'react';
import type { SyncEngine, SyncState } from '../../data/sync/engine';
import type { ConflictRecord } from '../../data/sync/conflicts';
import { useOptionalStores } from '../../state/stores-context';

const NO_UNSUBSCRIBE = () => undefined;

/** The engine of the open workspace, or `null` when there is none (no account, tests). */
export function useSyncEngine(): SyncEngine | null {
  return useOptionalStores()?.sync ?? null;
}

export function useSyncState(): SyncState | null {
  const engine = useSyncEngine();
  const subscribe = useCallback(
    (onChange: () => void) => (engine ? engine.state.subscribe(onChange) : NO_UNSUBSCRIBE),
    [engine],
  );
  return useSyncExternalStore(subscribe, () => (engine ? engine.state.getState() : null));
}

/** Unresolved conflicts and notices, reloaded whenever the sync state could have changed them. */
export function useConflicts(): { conflicts: ConflictRecord[]; reload: () => void } {
  const engine = useSyncEngine();
  const state = useSyncState();
  const [conflicts, setConflicts] = useState<ConflictRecord[]>([]);
  const [version, setVersion] = useState(0);
  const trigger = state ? `${state.dataVersion}:${state.conflictCount}:${state.lastSyncedAt}` : '';

  useEffect(() => {
    if (!engine) return;
    let cancelled = false;
    engine
      .listConflicts()
      .then((list) => {
        if (!cancelled) setConflicts(list);
      })
      .catch((error: unknown) => console.error('Could not list sync conflicts', error));
    return () => {
      cancelled = true;
    };
  }, [engine, trigger, version]);

  return { conflicts, reload: () => setVersion((current) => current + 1) };
}
