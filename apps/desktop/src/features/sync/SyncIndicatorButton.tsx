import { useState } from 'react';
import { deriveIndicator } from '../../core/sync/indicator';
import { es } from '../../i18n/es';
import { SyncDialog } from './SyncDialog';
import { useSyncState } from './use-sync';

/** The ⟳ icon of SPEC §3.7: one state, a pending counter, and the details on click. */
export function SyncIndicatorButton() {
  const state = useSyncState();
  const [dialogOpen, setDialogOpen] = useState(false);
  if (!state) return null;

  const indicator = deriveIndicator({
    online: state.online,
    syncing: state.syncing,
    pendingCount: state.pendingCount,
    conflictCount: state.conflictCount,
    hasError: state.lastError !== null,
  });

  return (
    <>
      <button
        type="button"
        aria-label={es.sync.open}
        className="flex items-center gap-1 hover:text-fg"
        onClick={() => setDialogOpen(true)}
      >
        <span aria-hidden className={indicator === 'syncing' ? 'animate-spin' : undefined}>
          ⟳
        </span>
        <span>{es.sync.indicator[indicator]}</span>
        {state.pendingCount > 0 && <span>· {state.pendingCount}</span>}
      </button>
      {dialogOpen && <SyncDialog state={state} onClose={() => setDialogOpen(false)} />}
    </>
  );
}
