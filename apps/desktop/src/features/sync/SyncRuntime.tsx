import { useEffect } from 'react';
import { useStores } from '../../state/stores-context';
import { refreshFromDisk } from './refresh-from-disk';
import { useSyncEngine, useSyncState } from './use-sync';

/** Runs the sync engine while the workspace is open and reloads the screens when it changes data. */
export function SyncRuntime() {
  const stores = useStores();
  const engine = useSyncEngine();
  const dataVersion = useSyncState()?.dataVersion ?? 0;

  useEffect(() => {
    if (!engine) return;
    engine.start();
    return () => engine.stop();
  }, [engine]);

  useEffect(() => {
    if (dataVersion === 0) return;
    refreshFromDisk(stores).catch((error: unknown) =>
      console.error('Could not reload data after sync', error),
    );
  }, [dataVersion, stores]);

  return null;
}
