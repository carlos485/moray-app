import { useState } from 'react';
import { rowLabel } from '../../core/sync/conflict-diff';
import type { ConflictRecord } from '../../data/sync/conflicts';
import type { SyncState } from '../../data/sync/engine';
import { es } from '../../i18n/es';
import { Button } from '../../ui/Button';
import { Dialog } from '../../ui/Dialog';
import { ConflictDialog } from './ConflictDialog';
import { useConflicts, useSyncEngine } from './use-sync';

function describe(conflict: ConflictRecord): string {
  return es.sync.reasons[conflict.reason](
    es.sync.kinds[conflict.table],
    rowLabel(conflict.localPayload),
  );
}

function Status({ state }: { state: SyncState }) {
  return (
    <div className="flex flex-col gap-1">
      <p>{state.pendingCount > 0 ? es.sync.pendingCount(state.pendingCount) : es.sync.allClear}</p>
      <p className="text-fg-muted">
        {state.lastSyncedAt
          ? es.sync.lastSynced(new Date(state.lastSyncedAt).toLocaleString())
          : es.sync.neverSynced}
      </p>
      {!state.online && <p className="text-method-post">{es.sync.offlineHint}</p>}
      {state.lastError && (
        <p role="alert" className="text-method-delete">
          {es.sync.errors[state.lastError]}
        </p>
      )}
    </div>
  );
}

function ConflictList({
  title,
  conflicts,
  onOpen,
  onDismiss,
}: {
  title: string;
  conflicts: ConflictRecord[];
  onOpen: (conflict: ConflictRecord) => void;
  onDismiss?: (conflict: ConflictRecord) => void;
}) {
  if (conflicts.length === 0) return null;
  return (
    <section className="flex flex-col gap-2">
      <h3 className="font-semibold">{title}</h3>
      <ul className="flex flex-col gap-2">
        {conflicts.map((conflict) => (
          <li key={conflict.id} className="flex items-start justify-between gap-3">
            <span>{describe(conflict)}</span>
            <span className="flex shrink-0 gap-2">
              <Button onClick={() => onOpen(conflict)}>
                {conflict.resolutionNeeded ? es.sync.resolve : es.sync.viewMine}
              </Button>
              {onDismiss && <Button onClick={() => onDismiss(conflict)}>{es.sync.dismiss}</Button>}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function SyncDialog({ state, onClose }: { state: SyncState; onClose: () => void }) {
  const engine = useSyncEngine();
  const { conflicts, reload } = useConflicts();
  const [open, setOpen] = useState<ConflictRecord | null>(null);

  const dismiss = async (conflict: ConflictRecord) => {
    await engine?.dismissNotice(conflict.id);
    reload();
  };

  return (
    <>
      <Dialog
        title={es.sync.dialogTitle}
        onClose={onClose}
        footer={
          <>
            <Button onClick={onClose}>{es.common.close}</Button>
            <Button
              variant="primary"
              disabled={state.syncing}
              onClick={() => void engine?.syncNow()}
            >
              {es.sync.syncNow}
            </Button>
          </>
        }
      >
        <div className="flex flex-col gap-4">
          <Status state={state} />
          <ConflictList
            title={es.sync.conflictsTitle}
            conflicts={conflicts.filter((conflict) => conflict.resolutionNeeded)}
            onOpen={setOpen}
          />
          <ConflictList
            title={es.sync.noticesTitle}
            conflicts={conflicts.filter((conflict) => !conflict.resolutionNeeded)}
            onOpen={setOpen}
            onDismiss={(conflict) => void dismiss(conflict)}
          />
        </div>
      </Dialog>
      {open && (
        <ConflictDialog
          conflict={open}
          onClose={() => {
            setOpen(null);
            reload();
          }}
        />
      )}
    </>
  );
}
