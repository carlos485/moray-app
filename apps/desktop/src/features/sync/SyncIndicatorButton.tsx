import { useState } from 'react';
import { deriveIndicator, type SyncIndicator } from '../../core/sync/indicator';
import { es } from '../../i18n/es';
import { SyncDialog } from './SyncDialog';
import { useSyncState } from './use-sync';

const DOT_CLASS: Record<SyncIndicator, string> = {
  synced: 'bg-ok',
  syncing: 'animate-pulse bg-accent',
  pending: 'bg-warn',
  offline: 'bg-fg-muted',
  conflict: 'bg-warn',
  error: 'bg-method-delete',
};

/** The sync dot of SPEC §3.7: one state, a pending counter, and the details on click. */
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
        <span aria-hidden className={`h-[7px] w-[7px] rounded-full ${DOT_CLASS[indicator]}`} />
        <span>{es.sync.indicator[indicator]}</span>
        {state.pendingCount > 0 && <span>· {state.pendingCount}</span>}
      </button>
      {dialogOpen && <SyncDialog state={state} onClose={() => setDialogOpen(false)} />}
    </>
  );
}
